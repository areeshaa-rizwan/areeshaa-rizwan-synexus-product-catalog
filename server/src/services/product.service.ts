import mongoose from 'mongoose';
import {
  Category,
  MediaAsset,
  Product,
  SiteSettings,
  SlugRedirect,
  type IProduct,
  type IProductImage,
  type IUser
} from '../models/index.js';
import { Errors } from '../utils/errors.js';
import { escapeRegex } from '../utils/escapeHtml.js';
import { toPublicProductDTO, type PublicProductDTO } from '../utils/projections.js';
import { slugify } from '../utils/slug.js';
import { recordAudit } from './audit.service.js';
import { getAssetMap } from './media.service.js';

function parseIfMatchVersion(headerValue: string | undefined): number | null {
  if (!headerValue) return null;
  const cleaned = headerValue.replace(/^W\//i, '').replace(/["']/g, '').trim();
  const parsed = Number.parseInt(cleaned, 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : null;
}

function normalizeImages(
  images: Array<{ assetId: string; altText?: string; order?: number; isCover?: boolean }>
): IProductImage[] {
  const seen = new Set<string>();
  const normalized: IProductImage[] = [];
  for (const img of images) {
    if (seen.has(img.assetId)) continue;
    seen.add(img.assetId);
    normalized.push({
      assetId: new mongoose.Types.ObjectId(img.assetId),
      altText: (img.altText ?? '').trim(),
      order: normalized.length,
      isCover: Boolean(img.isCover)
    });
  }
  if (normalized.length > 0 && !normalized.some((i) => i.isCover)) {
    normalized[0].isCover = true;
  } else if (normalized.filter((i) => i.isCover).length > 1) {
    let found = false;
    for (const img of normalized) {
      if (img.isCover && !found) found = true;
      else img.isCover = false;
    }
  }
  return normalized;
}

async function verifyMediaAssetsReady(images: IProductImage[]) {
  if (images.length === 0) return;
  const ids = images.map((i) => i.assetId);
  const readyCount = await MediaAsset.countDocuments({ _id: { $in: ids }, status: 'READY' });
  if (readyCount !== ids.length) {
    throw Errors.badRequest('One or more selected images are unavailable or still processing.');
  }
}

export async function listPublicProducts(query: {
  q?: string;
  category?: string;
  availability?: 'AVAILABLE' | 'UNAVAILABLE' | 'ON_REQUEST';
  minPrice?: number;
  maxPrice?: number;
  sort: 'newest' | 'name_asc' | 'name_desc' | 'price_asc' | 'price_desc';
  featured?: boolean;
  page: number;
  limit: number;
}) {
  const filter: Record<string, unknown> = { status: 'PUBLISHED' };

  if (query.category) {
    const cat = await Category.findOne({ slug: query.category.toLowerCase(), isActive: true }).lean();
    if (!cat) {
      return {
        items: [] as PublicProductDTO[],
        pagination: { page: query.page, limit: query.limit, total: 0, totalPages: 1 }
      };
    }
    filter.categoryId = cat._id;
  }

  if (query.availability) {
    filter.availability = query.availability;
  }

  if (query.featured) {
    filter.isFeatured = true;
  }

  // Price filter applies ONLY to publicly visible FIXED prices (never leaks hidden/on_request amounts)
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.priceMode = 'FIXED';
    const range: Record<string, number> = {};
    if (query.minPrice !== undefined) range.$gte = query.minPrice;
    if (query.maxPrice !== undefined) range.$lte = query.maxPrice;
    filter.priceAmountMinor = range;
  }

  if (query.q && query.q.trim()) {
    const rx = new RegExp(escapeRegex(query.q.trim()), 'i');
    filter.$or = [
      { title: rx },
      { sku: rx },
      { brand: rx },
      {
        specifications: {
          $elemMatch: {
            searchable: { $ne: false },
            $or: [{ key: rx }, { value: rx }]
          }
        }
      }
    ];
  }

  let sortSpec: Record<string, 1 | -1> = { publishedAt: -1, createdAt: -1 };
  if (query.sort === 'name_asc') sortSpec = { title: 1 };
  else if (query.sort === 'name_desc') sortSpec = { title: -1 };
  else if (query.sort === 'price_asc' || query.sort === 'price_desc') {
    // Only filter FIXED prices for price sorting so hidden/on-request products don't reveal ordering via hidden values
    filter.priceMode = 'FIXED';
    sortSpec = { priceAmountMinor: query.sort === 'price_asc' ? 1 : -1, publishedAt: -1 };
  }

  const skip = (query.page - 1) * query.limit;
  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('categoryId', 'name slug isActive')
      .sort(sortSpec)
      .skip(skip)
      .limit(query.limit)
      .lean(),
    Product.countDocuments(filter)
  ]);

  const assetIds = products.flatMap((p) =>
    ((p.images as Array<{ assetId: mongoose.Types.ObjectId }>) ?? []).map((i) => i.assetId)
  );
  const assetMap = await getAssetMap(assetIds);

  return {
    items: products.map((p) => toPublicProductDTO(p, assetMap, false)),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit))
    }
  };
}

export async function getPublicProductBySlug(slug: string) {
  const normalized = slug.toLowerCase().trim();
  const product = await Product.findOne({ slug: normalized, status: 'PUBLISHED' })
    .populate('categoryId', 'name slug description isActive')
    .lean();

  if (!product) {
    const redirect = await SlugRedirect.findOne({ entityType: 'PRODUCT', oldSlug: normalized }).lean();
    if (redirect) {
      const target = await Product.findOne({ _id: redirect.entityId, status: 'PUBLISHED' }).lean();
      if (target) {
        return { redirectTo: target.slug as string };
      }
    }
    return null;
  }

  const relatedRaw = await Product.find({
    status: 'PUBLISHED',
    categoryId: product.categoryId,
    _id: { $ne: product._id }
  })
    .populate('categoryId', 'name slug')
    .sort({ isFeatured: -1, publishedAt: -1 })
    .limit(4)
    .lean();

  const allAssetIds = [
    ...(product.images ?? []).map((i) => i.assetId),
    ...relatedRaw.flatMap((r) => (r.images ?? []).map((i) => i.assetId))
  ];
  const assetMap = await getAssetMap(allAssetIds);

  return {
    product: toPublicProductDTO(product, assetMap, true),
    related: relatedRaw.map((r) => toPublicProductDTO(r, assetMap, false))
  };
}

export async function getFeaturedOrFallbackProducts(featuredIds: mongoose.Types.ObjectId[], limit = 6) {
  let products: Array<Record<string, any>> = [];

  if (featuredIds.length > 0) {
    const selected = await Product.find({ _id: { $in: featuredIds }, status: 'PUBLISHED' })
      .populate('categoryId', 'name slug')
      .lean();
    const byId = new Map(selected.map((p) => [String(p._id), p]));
    products = featuredIds
      .map((id) => byId.get(String(id)))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .slice(0, limit);
  }

  if (products.length === 0) {
    products = await Product.find({ status: 'PUBLISHED', isFeatured: true })
      .populate('categoryId', 'name slug')
      .sort({ publishedAt: -1 })
      .limit(limit)
      .lean();
  }

  // Fallback to recently published products when no featured products exist
  if (products.length === 0) {
    products = await Product.find({ status: 'PUBLISHED' })
      .populate('categoryId', 'name slug')
      .sort({ publishedAt: -1, createdAt: -1 })
      .limit(limit)
      .lean();
  }

  const assetIds = products.flatMap((p) =>
    ((p.images as Array<{ assetId: mongoose.Types.ObjectId }>) ?? []).map((i) => i.assetId)
  );
  const assetMap = await getAssetMap(assetIds);
  return products.map((p) => toPublicProductDTO(p, assetMap, false));
}

export async function listAdminProducts(query: {
  q?: string;
  category?: string;
  status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED' | 'PURGED';
  availability?: 'AVAILABLE' | 'UNAVAILABLE' | 'ON_REQUEST';
  featured?: boolean;
  sort: 'updated' | 'newest' | 'name_asc' | 'name_desc';
  page: number;
  limit: number;
}) {
  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;
  else filter.status = { $ne: 'PURGED' };

  if (query.category) {
    if (mongoose.Types.ObjectId.isValid(query.category)) {
      filter.categoryId = new mongoose.Types.ObjectId(query.category);
    } else {
      const cat = await Category.findOne({ slug: query.category.toLowerCase() }).lean();
      if (cat) filter.categoryId = cat._id;
      else return { items: [], assetMap: new Map(), pagination: { page: query.page, limit: query.limit, total: 0, totalPages: 1 } };
    }
  }
  if (query.availability) filter.availability = query.availability;
  if (query.featured !== undefined) filter.isFeatured = query.featured;
  if (query.q && query.q.trim()) {
    const rx = new RegExp(escapeRegex(query.q.trim()), 'i');
    filter.$or = [{ title: rx }, { sku: rx }, { brand: rx }, { slug: rx }];
  }

  let sortSpec: Record<string, 1 | -1> = { updatedAt: -1 };
  if (query.sort === 'newest') sortSpec = { createdAt: -1 };
  else if (query.sort === 'name_asc') sortSpec = { title: 1 };
  else if (query.sort === 'name_desc') sortSpec = { title: -1 };

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    Product.find(filter).populate('categoryId', 'name slug isActive').sort(sortSpec).skip(skip).limit(query.limit).lean(),
    Product.countDocuments(filter)
  ]);

  const assetIds = items.flatMap((p) => (p.images ?? []).map((i) => i.assetId));
  const assetMap = await getAssetMap(assetIds);

  return {
    items,
    assetMap,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit))
    }
  };
}

export async function getAdminProductById(id: string) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw Errors.badRequest('Invalid product ID.');
  const product = await Product.findById(id).populate('categoryId', 'name slug isActive').lean();
  if (!product) throw Errors.notFound('Product not found.');
  const assetMap = await getAssetMap((product.images ?? []).map((i) => i.assetId));
  return { product, assetMap };
}

export async function createProduct(
  input: {
    title: string;
    slug?: string;
    sku?: string | null;
    categoryId: string;
    description?: string;
    brand?: string;
    specifications?: Array<{ key: string; value: string; searchable?: boolean }>;
    priceMode: 'FIXED' | 'ON_REQUEST' | 'HIDDEN';
    priceAmountMinor?: number | null;
    currency?: string;
    availability: 'AVAILABLE' | 'UNAVAILABLE' | 'ON_REQUEST';
    images?: Array<{ assetId: string; altText?: string; order?: number; isCover?: boolean }>;
    isFeatured?: boolean;
  },
  actor: IUser,
  ip?: string
) {
  const category = await Category.findById(input.categoryId).lean();
  if (!category) throw Errors.badRequest('Selected category does not exist.');

  const slug = input.slug ? slugify(input.slug) : slugify(input.title);
  if (!slug || slug.length < 2) throw Errors.badRequest('Please enter a valid title or slug.');
  const existingSlug = await Product.findOne({ slug }).lean();
  if (existingSlug) {
    throw Errors.conflict('A product with this slug already exists.', 'DUPLICATE_SLUG', {
      fieldErrors: { slug: 'Slug is already in use.' }
    });
  }

  const normalizedSku = input.sku && input.sku.trim() ? input.sku.trim() : undefined;
  if (normalizedSku) {
    const existingSku = await Product.findOne({ sku: normalizedSku }).lean();
    if (existingSku) {
      throw Errors.conflict('A product with this SKU already exists.', 'DUPLICATE_SKU', {
        fieldErrors: { sku: 'SKU is already assigned to another product.' }
      });
    }
  }

  const images = normalizeImages(input.images ?? []);
  await verifyMediaAssetsReady(images);

  const settings = await SiteSettings.findOne({ key: 'default' }).lean();
  const currency = input.currency ?? settings?.defaultCurrency ?? 'PKR';

  // Strictly clear stored price amount for non-FIXED modes
  const priceAmountMinor =
    input.priceMode === 'FIXED' ? Math.max(0, input.priceAmountMinor ?? 0) : null;

  const doc = await Product.create({
    title: input.title,
    slug,
    ...(normalizedSku ? { sku: normalizedSku } : {}),
    categoryId: category._id,
    description: input.description ?? '',
    brand: input.brand ?? '',
    specifications: input.specifications ?? [],
    priceMode: input.priceMode,
    priceAmountMinor,
    currency,
    availability: input.availability,
    images,
    isFeatured: input.isFeatured ?? false,
    status: 'DRAFT',
    version: 1,
    createdBy: actor._id,
    updatedBy: actor._id
  });

  await recordAudit({
    actor,
    action: 'PRODUCT_CREATED',
    resourceType: 'PRODUCT',
    resourceId: String(doc._id),
    summary: `Created draft product "${doc.title}".`,
    ip
  });

  return getAdminProductById(String(doc._id));
}

export async function updateProduct(
  id: string,
  input: {
    title?: string;
    slug?: string;
    sku?: string | null;
    categoryId?: string;
    description?: string;
    brand?: string;
    specifications?: Array<{ key: string; value: string; searchable?: boolean }>;
    priceMode?: 'FIXED' | 'ON_REQUEST' | 'HIDDEN';
    priceAmountMinor?: number | null;
    currency?: string;
    availability?: 'AVAILABLE' | 'UNAVAILABLE' | 'ON_REQUEST';
    images?: Array<{ assetId: string; altText?: string; order?: number; isCover?: boolean }>;
    isFeatured?: boolean;
  },
  ifMatchHeader: string | undefined,
  actor: IUser,
  ip?: string
) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw Errors.badRequest('Invalid product ID.');
  const expectedVersion = parseIfMatchVersion(ifMatchHeader);
  if (expectedVersion === null) {
    throw Errors.preconditionRequired(
      'The If-Match header with the current product version is required to update a product.'
    );
  }

  const product = await Product.findById(id);
  if (!product || product.status === 'PURGED') throw Errors.notFound('Product not found.');

  if (product.version !== expectedVersion) {
    throw Errors.preconditionFailed(
      'This product was updated by another session. Reload the latest version before saving your changes.',
      { currentVersion: product.version, expectedVersion }
    );
  }

  const oldSlug = product.slug;
  if (input.slug !== undefined) {
    const nextSlug = slugify(input.slug);
    if (nextSlug !== product.slug) {
      const conflict = await Product.findOne({ slug: nextSlug, _id: { $ne: product._id } }).lean();
      if (conflict) {
        throw Errors.conflict('A product with this slug already exists.', 'DUPLICATE_SLUG', {
          fieldErrors: { slug: 'Slug is already in use.' }
        });
      }
      product.slug = nextSlug;
    }
  }

  if (input.sku !== undefined) {
    const nextSku = input.sku && input.sku.trim() ? input.sku.trim() : undefined;
    if (nextSku && nextSku !== product.sku) {
      const conflict = await Product.findOne({ sku: nextSku, _id: { $ne: product._id } }).lean();
      if (conflict) {
        throw Errors.conflict('A product with this SKU already exists.', 'DUPLICATE_SKU', {
          fieldErrors: { sku: 'SKU is already assigned to another product.' }
        });
      }
    }
    product.sku = nextSku;
  }

  if (input.categoryId !== undefined) {
    const cat = await Category.findById(input.categoryId).lean();
    if (!cat) throw Errors.badRequest('Selected category does not exist.');
    if (product.status === 'PUBLISHED' && !cat.isActive) {
      throw Errors.conflict('A published product must belong to an active category.');
    }
    product.categoryId = cat._id;
  }

  if (input.images !== undefined) {
    const normalized = normalizeImages(input.images);
    await verifyMediaAssetsReady(normalized);
    product.images = normalized;
  }

  if (input.title !== undefined) product.title = input.title;
  if (input.description !== undefined) product.description = input.description;
  if (input.brand !== undefined) product.brand = input.brand;
  if (input.specifications !== undefined) product.specifications = input.specifications.map((s) => ({
    key: s.key,
    value: s.value,
    searchable: s.searchable !== false
  }));
  if (input.availability !== undefined) product.availability = input.availability;
  if (input.isFeatured !== undefined) product.isFeatured = input.isFeatured;
  if (input.currency !== undefined) product.currency = input.currency;

  const nextPriceMode = input.priceMode ?? product.priceMode;
  product.priceMode = nextPriceMode;
  if (nextPriceMode === 'FIXED') {
    const amt = input.priceAmountMinor !== undefined ? input.priceAmountMinor : product.priceAmountMinor;
    if (amt === null || amt === undefined || amt < 0) {
      throw Errors.badRequest('A non-negative price amount is required when price mode is Fixed.', {
        fieldErrors: { priceAmountMinor: 'Enter a valid non-negative price amount.' }
      });
    }
    product.priceAmountMinor = amt;
  } else {
    // Strictly clear stored public price amount for ON_REQUEST and HIDDEN modes
    product.priceAmountMinor = null;
  }

  // If product is currently PUBLISHED, ensure edits keep it valid
  if (product.status === 'PUBLISHED') {
    await validatePublishReadiness(product);
  }

  // Optimistic concurrency update
  const updateQuery: Record<string, unknown> = {
    _id: product._id,
    version: product.version
  };
  const setFields: Record<string, unknown> = {
    title: product.title,
    slug: product.slug,
    categoryId: product.categoryId,
    description: product.description,
    brand: product.brand,
    specifications: product.specifications,
    priceMode: product.priceMode,
    priceAmountMinor: product.priceAmountMinor,
    currency: product.currency,
    availability: product.availability,
    images: product.images,
    isFeatured: product.isFeatured,
    updatedBy: actor._id
  };
  const unsetFields: Record<string, string> = {};
  if (product.sku) setFields.sku = product.sku;
  else unsetFields.sku = '';

  const updateDoc: Record<string, unknown> = {
    $set: setFields,
    $inc: { version: 1 }
  };
  if (Object.keys(unsetFields).length > 0) updateDoc.$unset = unsetFields;

  const updated = await Product.findOneAndUpdate(updateQuery, updateDoc, { new: true });
  if (!updated) {
    throw Errors.preconditionFailed(
      'Concurrent modification detected. Please reload the product before saving.'
    );
  }

  if (oldSlug !== updated.slug) {
    await SlugRedirect.findOneAndUpdate(
      { entityType: 'PRODUCT', oldSlug },
      { $set: { newSlug: updated.slug, entityId: updated._id } },
      { upsert: true }
    );
    await SlugRedirect.deleteMany({ entityType: 'PRODUCT', oldSlug: updated.slug });
  }

  await recordAudit({
    actor,
    action: 'PRODUCT_UPDATED',
    resourceType: 'PRODUCT',
    resourceId: String(updated._id),
    summary: `Updated product "${updated.title}" (v${updated.version}).`,
    ip
  });

  return getAdminProductById(String(updated._id));
}

async function validatePublishReadiness(product: IProduct): Promise<void> {
  const issues: Record<string, string> = {};
  if (!product.title || product.title.trim().length < 2) {
    issues.title = 'A valid product title is required to publish.';
  }
  if (!product.description || product.description.trim().length === 0) {
    issues.description = 'A non-empty description is required to publish.';
  }
  const cat = await Category.findById(product.categoryId).lean();
  if (!cat || !cat.isActive) {
    issues.categoryId = 'An active category is required to publish.';
  }
  const cover = product.images.find((i) => i.isCover) ?? product.images[0];
  if (!cover) {
    issues.images = 'At least one cover image is required to publish.';
  } else {
    const asset = await MediaAsset.findOne({ _id: cover.assetId, status: 'READY' }).lean();
    if (!asset) {
      issues.images = 'The cover image must be ready and available before publishing.';
    }
    const effectiveAlt = (cover.altText || asset?.defaultAltText || '').trim();
    if (!effectiveAlt) {
      issues.images = 'The cover image must include descriptive alt text before publishing.';
    }
  }
  if (product.priceMode === 'FIXED' && (product.priceAmountMinor === null || product.priceAmountMinor < 0)) {
    issues.priceAmountMinor = 'A valid non-negative price is required for Fixed pricing.';
  }

  if (Object.keys(issues).length > 0) {
    throw Errors.unprocessable(
      'This product is not ready to be published. Please resolve the required fields first.',
      { fieldErrors: issues },
      'PUBLISH_REQUIREMENTS_NOT_MET'
    );
  }
}

export async function publishProduct(id: string, ifMatchHeader: string | undefined, actor: IUser, ip?: string) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw Errors.badRequest('Invalid product ID.');
  const expectedVersion = parseIfMatchVersion(ifMatchHeader);
  const product = await Product.findById(id);
  if (!product || product.status === 'PURGED') throw Errors.notFound('Product not found.');
  if (product.status === 'ARCHIVED') {
    throw Errors.conflict('Restore this archived product to draft before publishing it.');
  }
  if (expectedVersion !== null && product.version !== expectedVersion) {
    throw Errors.preconditionFailed('Product version mismatch. Reload and retry.');
  }

  await validatePublishReadiness(product);

  const updated = await Product.findOneAndUpdate(
    { _id: product._id, version: product.version },
    {
      $set: { status: 'PUBLISHED', publishedAt: product.publishedAt ?? new Date(), updatedBy: actor._id },
      $inc: { version: 1 }
    },
    { new: true }
  );
  if (!updated) throw Errors.preconditionFailed('Concurrent modification detected.');

  await recordAudit({
    actor,
    action: 'PRODUCT_PUBLISHED',
    resourceType: 'PRODUCT',
    resourceId: String(updated._id),
    summary: `Published product "${updated.title}".`,
    ip
  });

  return getAdminProductById(String(updated._id));
}

export async function unpublishProduct(id: string, ifMatchHeader: string | undefined, actor: IUser, ip?: string) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw Errors.badRequest('Invalid product ID.');
  const expectedVersion = parseIfMatchVersion(ifMatchHeader);
  const product = await Product.findById(id);
  if (!product || product.status === 'PURGED') throw Errors.notFound('Product not found.');
  if (expectedVersion !== null && product.version !== expectedVersion) {
    throw Errors.preconditionFailed('Product version mismatch. Reload and retry.');
  }

  const updated = await Product.findOneAndUpdate(
    { _id: product._id, version: product.version },
    { $set: { status: 'DRAFT', updatedBy: actor._id }, $inc: { version: 1 } },
    { new: true }
  );
  if (!updated) throw Errors.preconditionFailed('Concurrent modification detected.');

  await recordAudit({
    actor,
    action: 'PRODUCT_UNPUBLISHED',
    resourceType: 'PRODUCT',
    resourceId: String(updated._id),
    summary: `Unpublished product "${updated.title}" back to draft.`,
    ip
  });

  return getAdminProductById(String(updated._id));
}

export async function archiveProduct(id: string, ifMatchHeader: string | undefined, actor: IUser, ip?: string) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw Errors.badRequest('Invalid product ID.');
  const expectedVersion = parseIfMatchVersion(ifMatchHeader);
  const product = await Product.findById(id);
  if (!product || product.status === 'PURGED') throw Errors.notFound('Product not found.');
  if (expectedVersion !== null && product.version !== expectedVersion) {
    throw Errors.preconditionFailed('Product version mismatch. Reload and retry.');
  }

  const updated = await Product.findOneAndUpdate(
    { _id: product._id, version: product.version },
    { $set: { status: 'ARCHIVED', archivedAt: new Date(), isFeatured: false, updatedBy: actor._id }, $inc: { version: 1 } },
    { new: true }
  );
  if (!updated) throw Errors.preconditionFailed('Concurrent modification detected.');

  // Remove from featured list in site settings
  await SiteSettings.updateOne(
    { key: 'default' },
    { $pull: { featuredProductIds: product._id } }
  );

  await recordAudit({
    actor,
    action: 'PRODUCT_ARCHIVED',
    resourceType: 'PRODUCT',
    resourceId: String(updated._id),
    summary: `Archived product "${updated.title}".`,
    ip
  });

  return getAdminProductById(String(updated._id));
}

export async function restoreProduct(id: string, ifMatchHeader: string | undefined, actor: IUser, ip?: string) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw Errors.badRequest('Invalid product ID.');
  const expectedVersion = parseIfMatchVersion(ifMatchHeader);
  const product = await Product.findById(id);
  if (!product || product.status === 'PURGED') throw Errors.notFound('Product not found.');
  if (product.status !== 'ARCHIVED') {
    throw Errors.conflict('Only archived products can be restored.');
  }
  if (expectedVersion !== null && product.version !== expectedVersion) {
    throw Errors.preconditionFailed('Product version mismatch. Reload and retry.');
  }

  // Restored products always return to DRAFT per SRS
  const updated = await Product.findOneAndUpdate(
    { _id: product._id, version: product.version },
    { $set: { status: 'DRAFT', archivedAt: null, updatedBy: actor._id }, $inc: { version: 1 } },
    { new: true }
  );
  if (!updated) throw Errors.preconditionFailed('Concurrent modification detected.');

  await recordAudit({
    actor,
    action: 'PRODUCT_RESTORED',
    resourceType: 'PRODUCT',
    resourceId: String(updated._id),
    summary: `Restored archived product "${updated.title}" to draft.`,
    ip
  });

  return getAdminProductById(String(updated._id));
}

export async function purgeProduct(id: string, actor: IUser, ip?: string) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw Errors.badRequest('Invalid product ID.');
  const product = await Product.findById(id);
  if (!product) throw Errors.notFound('Product not found.');
  if (product.status !== 'ARCHIVED') {
    throw Errors.conflict(
      'Only archived products can be permanently deleted (purged). Archive this product first.',
      'PRODUCT_NOT_ARCHIVED'
    );
  }

  const title = product.title;
  await Product.deleteOne({ _id: product._id });
  await SlugRedirect.deleteMany({ entityType: 'PRODUCT', entityId: product._id });
  await SiteSettings.updateOne({ key: 'default' }, { $pull: { featuredProductIds: product._id } });

  await recordAudit({
    actor,
    action: 'PRODUCT_PURGED',
    resourceType: 'PRODUCT',
    resourceId: id,
    summary: `Permanently purged archived product "${title}".`,
    ip
  });

  return { purgedId: id, title };
}

export interface BulkActionResultItem {
  id: string;
  title?: string;
  success: boolean;
  status?: string;
  error?: string;
}

export async function bulkProductAction(
  action: 'archive' | 'unpublish',
  ids: string[],
  actor: IUser,
  ip?: string
): Promise<BulkActionResultItem[]> {
  const uniqueIds = Array.from(new Set(ids));
  const results: BulkActionResultItem[] = [];

  for (const id of uniqueIds) {
    try {
      if (!mongoose.Types.ObjectId.isValid(id)) {
        results.push({ id, success: false, error: 'Invalid product ID.' });
        continue;
      }
      const existing = await Product.findById(id).lean();
      if (!existing || existing.status === 'PURGED') {
        results.push({ id, success: false, error: 'Product not found.' });
        continue;
      }
      if (action === 'archive') {
        if (existing.status === 'ARCHIVED') {
          results.push({ id, title: existing.title, success: true, status: 'ARCHIVED' });
          continue;
        }
        const { product } = await archiveProduct(id, `"${existing.version}"`, actor, ip);
        results.push({ id, title: product.title, success: true, status: product.status });
      } else {
        if (existing.status !== 'PUBLISHED') {
          results.push({
            id,
            title: existing.title,
            success: false,
            error: `Cannot unpublish item in ${existing.status} state.`
          });
          continue;
        }
        const { product } = await unpublishProduct(id, `"${existing.version}"`, actor, ip);
        results.push({ id, title: product.title, success: true, status: product.status });
      }
    } catch (err) {
      results.push({
        id,
        success: false,
        error: err instanceof Error ? err.message : 'Operation failed.'
      });
    }
  }

  return results;
}
