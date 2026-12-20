/* eslint-disable @typescript-eslint/no-explicit-any */
import type {
  IAuditLog,
  ICategory,
  IInquiry,
  IMediaAsset,
  IProduct,
  ISiteSettings,
  IUser
} from '../models/index.js';
import { formatMinorUnits } from './money.js';

export type PlainDoc<T> = { [K in keyof T]?: any } & Record<string, any>;

export interface PublicMediaDTO {
  id: string;
  url: string;
  format: string;
  width: number;
  height: number;
  altText: string;
}

export function buildResponsiveCloudinaryUrl(url: string, width: number, provider?: string): string {
  if (!url || provider !== 'cloudinary' || !url.includes('/image/upload/')) return url;
  return url.replace('/image/upload/', `/image/upload/f_auto,q_auto,w_${width},c_limit/`);
}

export function toPublicMediaDTO(
  asset: PlainDoc<IMediaAsset> | null | undefined,
  altOverride?: string
): PublicMediaDTO | null {
  if (!asset || !asset._id || !asset.secureUrl || asset.status === 'DELETED') return null;
  return {
    id: String(asset._id),
    url: String(asset.secureUrl),
    format: String(asset.format ?? 'webp'),
    width: Number(asset.width ?? 800),
    height: Number(asset.height ?? 600),
    altText: String(altOverride ?? asset.defaultAltText ?? '').trim()
  };
}

export interface AdminMediaDTO extends PublicMediaDTO {
  provider: string;
  publicId: string;
  bytes: number;
  originalFilename: string;
  defaultAltText: string;
  status: string;
  referenceCount?: number;
  createdAt: string;
}

export function toAdminMediaDTO(
  asset: PlainDoc<IMediaAsset>,
  referenceCount?: number
): AdminMediaDTO {
  return {
    id: String(asset._id),
    provider: String(asset.provider ?? 'cloudinary'),
    publicId: String(asset.publicId ?? ''),
    url: String(asset.secureUrl ?? ''),
    format: String(asset.format ?? 'webp'),
    bytes: Number(asset.bytes ?? 0),
    width: Number(asset.width ?? 0),
    height: Number(asset.height ?? 0),
    originalFilename: String(asset.originalFilename ?? ''),
    defaultAltText: String(asset.defaultAltText ?? ''),
    altText: String(asset.defaultAltText ?? ''),
    status: String(asset.status ?? 'READY'),
    referenceCount,
    createdAt: asset.createdAt ? new Date(asset.createdAt).toISOString() : new Date().toISOString()
  };
}

export function toPublicCategoryDTO(
  cat: PlainDoc<ICategory>,
  productCount?: number
) {
  const imageObj =
    cat.imageId && typeof cat.imageId === 'object' && 'secureUrl' in (cat.imageId as object)
      ? toPublicMediaDTO(cat.imageId as PlainDoc<IMediaAsset>)
      : null;
  return {
    id: String(cat._id),
    name: String(cat.name ?? ''),
    slug: String(cat.slug ?? ''),
    description: String(cat.description ?? ''),
    image: imageObj,
    displayOrder: Number(cat.displayOrder ?? 0),
    ...(productCount !== undefined ? { productCount } : {})
  };
}

export function toAdminCategoryDTO(
  cat: PlainDoc<ICategory>,
  dependencies?: { total: number; published: number; draft: number; archived: number }
) {
  const imageObj =
    cat.imageId && typeof cat.imageId === 'object' && 'secureUrl' in (cat.imageId as object)
      ? toAdminMediaDTO(cat.imageId as PlainDoc<IMediaAsset>)
      : null;
  return {
    id: String(cat._id),
    name: String(cat.name ?? ''),
    slug: String(cat.slug ?? ''),
    description: String(cat.description ?? ''),
    imageId: imageObj ? imageObj.id : cat.imageId ? String(cat.imageId) : null,
    image: imageObj,
    displayOrder: Number(cat.displayOrder ?? 0),
    isActive: Boolean(cat.isActive),
    dependencies: dependencies ?? { total: 0, published: 0, draft: 0, archived: 0 },
    createdAt: cat.createdAt ? new Date(cat.createdAt).toISOString() : null,
    updatedAt: cat.updatedAt ? new Date(cat.updatedAt).toISOString() : null
  };
}

export interface PublicProductDTO {
  id: string;
  title: string;
  slug: string;
  sku: string | null;
  brand: string;
  description: string;
  category: { id: string; name: string; slug: string } | null;
  specifications: Array<{ key: string; value: string }>;
  priceMode: 'FIXED' | 'ON_REQUEST' | 'HIDDEN';
  priceDisplay: string | null;
  priceAmountMinor?: number;
  currency?: string;
  availability: 'AVAILABLE' | 'UNAVAILABLE' | 'ON_REQUEST';
  coverImage: PublicMediaDTO | null;
  images: Array<PublicMediaDTO & { order: number; isCover: boolean }>;
  isFeatured: boolean;
  publishedAt: string | null;
}

/**
 * Explicit public product projection.
 * CRITICAL: Never exposes priceAmountMinor or currency when priceMode !== 'FIXED'.
 * Never exposes internal workflow metadata (status, version, createdBy, updatedBy, archivedAt).
 */
export function toPublicProductDTO(
  product: PlainDoc<IProduct>,
  assetMap: Map<string, PlainDoc<IMediaAsset>>,
  includeFullGallery = true
): PublicProductDTO {
  const categoryObj =
    product.categoryId &&
    typeof product.categoryId === 'object' &&
    'name' in (product.categoryId as object)
      ? (product.categoryId as PlainDoc<ICategory>)
      : null;

  const rawImages: any[] = Array.isArray(product.images) ? product.images : [];
  const sortedImages = [...rawImages]
    .sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0))
    .map((img) => {
      const asset = assetMap.get(String(img.assetId));
      const dto = toPublicMediaDTO(
        asset,
        img.altText || asset?.defaultAltText || product.title || ''
      );
      if (!dto) return null;
      return {
        ...dto,
        order: Number(img.order ?? 0),
        isCover: Boolean(img.isCover)
      };
    })
    .filter((img): img is PublicMediaDTO & { order: number; isCover: boolean } => img !== null);

  const coverImage = sortedImages.find((img) => img.isCover) ?? sortedImages[0] ?? null;

  const isFixed =
    product.priceMode === 'FIXED' &&
    typeof product.priceAmountMinor === 'number' &&
    Number.isFinite(product.priceAmountMinor);

  const base: PublicProductDTO = {
    id: String(product._id),
    title: String(product.title ?? ''),
    slug: String(product.slug ?? ''),
    sku: product.sku ? String(product.sku) : null,
    brand: String(product.brand ?? ''),
    description: String(product.description ?? ''),
    category: categoryObj
      ? {
          id: String(categoryObj._id),
          name: String(categoryObj.name ?? ''),
          slug: String(categoryObj.slug ?? '')
        }
      : null,
    specifications: (Array.isArray(product.specifications) ? product.specifications : []).map(
      (s: any) => ({
        key: String(s.key),
        value: String(s.value)
      })
    ),
    priceMode: product.priceMode ?? 'ON_REQUEST',
    priceDisplay: isFixed
      ? formatMinorUnits(product.priceAmountMinor as number, String(product.currency ?? 'PKR'))
      : product.priceMode === 'ON_REQUEST'
        ? 'Price on request'
        : null,
    availability: product.availability ?? 'AVAILABLE',
    coverImage,
    images: includeFullGallery ? sortedImages : coverImage ? [coverImage] : [],
    isFeatured: Boolean(product.isFeatured),
    publishedAt: product.publishedAt ? new Date(product.publishedAt).toISOString() : null
  };

  if (isFixed) {
    base.priceAmountMinor = product.priceAmountMinor as number;
    base.currency = String(product.currency ?? 'PKR');
  }

  return base;
}

export function toAdminProductDTO(
  product: PlainDoc<IProduct>,
  assetMap: Map<string, PlainDoc<IMediaAsset>>
) {
  const categoryObj =
    product.categoryId &&
    typeof product.categoryId === 'object' &&
    'name' in (product.categoryId as object)
      ? (product.categoryId as PlainDoc<ICategory>)
      : null;

  const rawImages: any[] = Array.isArray(product.images) ? product.images : [];
  const sortedImages = [...rawImages]
    .sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0))
    .map((img) => {
      const asset = assetMap.get(String(img.assetId));
      return {
        assetId: String(img.assetId),
        url: String(asset?.secureUrl ?? ''),
        provider: String(asset?.provider ?? 'cloudinary'),
        format: String(asset?.format ?? 'webp'),
        width: Number(asset?.width ?? 0),
        height: Number(asset?.height ?? 0),
        assetStatus: String(asset?.status ?? 'MISSING'),
        altText: String(img.altText ?? ''),
        order: Number(img.order ?? 0),
        isCover: Boolean(img.isCover)
      };
    });

  const coverImage = sortedImages.find((img) => img.isCover) ?? sortedImages[0] ?? null;

  return {
    id: String(product._id),
    title: String(product.title ?? ''),
    slug: String(product.slug ?? ''),
    sku: String(product.sku ?? ''),
    categoryId: categoryObj
      ? String(categoryObj._id)
      : product.categoryId
        ? String(product.categoryId)
        : '',
    category: categoryObj
      ? {
          id: String(categoryObj._id),
          name: String(categoryObj.name ?? ''),
          slug: String(categoryObj.slug ?? ''),
          isActive: Boolean(categoryObj.isActive)
        }
      : null,
    description: String(product.description ?? ''),
    brand: String(product.brand ?? ''),
    specifications: (Array.isArray(product.specifications) ? product.specifications : []).map(
      (s: any) => ({
        key: String(s.key),
        value: String(s.value),
        searchable: s.searchable !== false
      })
    ),
    priceMode: product.priceMode ?? 'ON_REQUEST',
    priceAmountMinor: product.priceMode === 'FIXED' ? product.priceAmountMinor ?? null : null,
    currency: String(product.currency ?? 'PKR'),
    availability: product.availability ?? 'AVAILABLE',
    images: sortedImages,
    coverImage,
    isFeatured: Boolean(product.isFeatured),
    status: product.status ?? 'DRAFT',
    version: Number(product.version ?? 1),
    publishedAt: product.publishedAt ? new Date(product.publishedAt).toISOString() : null,
    archivedAt: product.archivedAt ? new Date(product.archivedAt).toISOString() : null,
    purgedAt: product.purgedAt ? new Date(product.purgedAt).toISOString() : null,
    createdAt: product.createdAt ? new Date(product.createdAt).toISOString() : null,
    updatedAt: product.updatedAt ? new Date(product.updatedAt).toISOString() : null
  };
}

export function toPublicUserDTO(user: PlainDoc<IUser>) {
  return {
    id: String(user._id),
    name: String(user.name ?? ''),
    email: String(user.email ?? ''),
    role: user.role ?? 'EDITOR',
    status: user.status ?? 'ACTIVE',
    mfaEnabled: Boolean(user.mfaEnabled),
    lastLoginAt: user.lastLoginAt ? new Date(user.lastLoginAt).toISOString() : null,
    createdAt: user.createdAt ? new Date(user.createdAt).toISOString() : null
  };
}

export function toAdminInquiryDTO(inquiry: PlainDoc<IInquiry>) {
  const notes: any[] = Array.isArray(inquiry.internalNotes) ? inquiry.internalNotes : [];
  return {
    id: String(inquiry._id),
    name: String(inquiry.name ?? ''),
    email: String(inquiry.email ?? ''),
    phone: String(inquiry.phone ?? ''),
    productId: inquiry.productId ? String(inquiry.productId) : null,
    productTitleSnapshot: String(inquiry.productTitleSnapshot ?? ''),
    productSlugSnapshot: String(inquiry.productSlugSnapshot ?? ''),
    message: String(inquiry.message ?? ''),
    status: inquiry.status ?? 'NEW',
    internalNotes: notes.map((n) => ({
      id: String(n._id),
      body: String(n.body),
      authorId: String(n.authorId),
      authorName: String(n.authorName),
      createdAt: n.createdAt ? new Date(n.createdAt).toISOString() : null
    })),
    privacyAcceptedAt: inquiry.privacyAcceptedAt
      ? new Date(inquiry.privacyAcceptedAt).toISOString()
      : null,
    createdAt: inquiry.createdAt ? new Date(inquiry.createdAt).toISOString() : null,
    updatedAt: inquiry.updatedAt ? new Date(inquiry.updatedAt).toISOString() : null
  };
}

export function toAuditLogDTO(log: PlainDoc<IAuditLog>) {
  return {
    id: String(log._id),
    actorId: log.actorId ? String(log.actorId) : null,
    actorEmail: String(log.actorEmail ?? 'system'),
    actorRole: String(log.actorRole ?? 'SYSTEM'),
    action: String(log.action ?? ''),
    resourceType: String(log.resourceType ?? ''),
    resourceId: String(log.resourceId ?? ''),
    summary: String(log.summary ?? ''),
    requestId: String(log.requestId ?? ''),
    metadata: (log.metadata as Record<string, unknown>) ?? {},
    createdAt: log.createdAt ? new Date(log.createdAt).toISOString() : null
  };
}

export function toPublicSiteSettingsDTO(
  settings: PlainDoc<ISiteSettings>,
  media: {
    logo: PublicMediaDTO | null;
    banner: PublicMediaDTO | null;
    ogImage: PublicMediaDTO | null;
  },
  featuredProducts: PublicProductDTO[]
) {
  return {
    businessName: String(settings.businessName ?? 'Synexus Softwares'),
    tagline: String(settings.tagline ?? ''),
    logo: media.logo,
    companyDescription: String(settings.companyDescription ?? ''),
    address: String(settings.address ?? ''),
    phone: String(settings.phone ?? ''),
    publicEmail: String(settings.publicEmail ?? ''),
    whatsappNumber: String(settings.whatsappNumber ?? ''),
    businessHours: String(settings.businessHours ?? ''),
    socialLinks: {
      linkedin: String(settings.socialLinks?.linkedin ?? ''),
      github: String(settings.socialLinks?.github ?? ''),
      x: String(settings.socialLinks?.x ?? ''),
      facebook: String(settings.socialLinks?.facebook ?? ''),
      instagram: String(settings.socialLinks?.instagram ?? ''),
      youtube: String(settings.socialLinks?.youtube ?? '')
    },
    homepageHeadline: String(settings.homepageHeadline ?? ''),
    homepageSubheadline: String(settings.homepageSubheadline ?? ''),
    homepageBanner: media.banner,
    featuredProducts,
    aboutTitle: String(settings.aboutTitle ?? 'About Synexus Softwares'),
    aboutContent: String(settings.aboutContent ?? ''),
    contactIntro: String(settings.contactIntro ?? ''),
    defaultCurrency: String(settings.defaultCurrency ?? 'PKR'),
    seo: {
      defaultTitle: String(settings.seoDefaultTitle ?? 'Synexus Softwares — Product Catalog'),
      titleTemplate: String(settings.seoTitleTemplate ?? '%s | Synexus Softwares'),
      defaultDescription: String(settings.seoDefaultDescription ?? ''),
      siteUrl: String(settings.seoSiteUrl ?? ''),
      ogImage: media.ogImage
    }
  };
}

