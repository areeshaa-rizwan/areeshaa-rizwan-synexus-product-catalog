import mongoose from 'mongoose';
import { runInTransaction } from '../config/db.js';
import { Category, MediaAsset, Product, SlugRedirect, type IUser } from '../models/index.js';
import { Errors } from '../utils/errors.js';
import { slugify } from '../utils/slug.js';
import { recordAudit } from './audit.service.js';

export async function getCategoryDependencies(categoryId: string) {
  const oid = new mongoose.Types.ObjectId(categoryId);
  const rows = await Product.aggregate<{ _id: string; count: number }>([
    { $match: { categoryId: oid, status: { $ne: 'PURGED' } } },
    { $group: { _id: '$status', count: { $sum: 1 } } }
  ]);
  const deps = { total: 0, published: 0, draft: 0, archived: 0 };
  for (const row of rows) {
    if (row._id === 'PUBLISHED') deps.published = row.count;
    else if (row._id === 'DRAFT') deps.draft = row.count;
    else if (row._id === 'ARCHIVED') deps.archived = row.count;
    deps.total += row.count;
  }
  return deps;
}

export async function listPublicCategories() {
  const categories = await Category.find({ isActive: true })
    .populate('imageId')
    .sort({ displayOrder: 1, name: 1 })
    .lean();

  const counts = await Product.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
    { $match: { status: 'PUBLISHED' } },
    { $group: { _id: '$categoryId', count: { $sum: 1 } } }
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));

  return categories.map((cat) => ({
    cat,
    productCount: countMap.get(String(cat._id)) ?? 0
  }));
}

export async function listAdminCategories() {
  const categories = await Category.find({})
    .populate('imageId')
    .sort({ displayOrder: 1, name: 1 })
    .lean();

  const stats = await Product.aggregate<{ _id: { categoryId: mongoose.Types.ObjectId; status: string }; count: number }>([
    { $match: { status: { $ne: 'PURGED' } } },
    { $group: { _id: { categoryId: '$categoryId', status: '$status' }, count: { $sum: 1 } } }
  ]);

  const depMap = new Map<string, { total: number; published: number; draft: number; archived: number }>();
  for (const row of stats) {
    const id = String(row._id.categoryId);
    const entry = depMap.get(id) ?? { total: 0, published: 0, draft: 0, archived: 0 };
    if (row._id.status === 'PUBLISHED') entry.published += row.count;
    else if (row._id.status === 'DRAFT') entry.draft += row.count;
    else if (row._id.status === 'ARCHIVED') entry.archived += row.count;
    entry.total += row.count;
    depMap.set(id, entry);
  }

  return categories.map((cat) => ({
    cat,
    dependencies: depMap.get(String(cat._id)) ?? { total: 0, published: 0, draft: 0, archived: 0 }
  }));
}

export async function createCategory(
  input: {
    name: string;
    slug?: string;
    description?: string;
    imageId?: string | null;
    displayOrder?: number;
    isActive?: boolean;
  },
  actor: IUser,
  ip?: string
) {
  const slug = input.slug ? slugify(input.slug) : slugify(input.name);
  if (!slug || slug.length < 2) {
    throw Errors.badRequest('Could not derive a valid slug from category name.');
  }
  const existing = await Category.findOne({ slug }).lean();
  if (existing) {
    throw Errors.conflict('A category with this slug already exists.', 'DUPLICATE_SLUG', {
      fieldErrors: { slug: 'Slug is already in use.' }
    });
  }

  if (input.imageId) {
    const img = await MediaAsset.findOne({ _id: input.imageId, status: 'READY' }).lean();
    if (!img) throw Errors.badRequest('Selected category image does not exist.');
  }

  const category = await Category.create({
    name: input.name,
    slug,
    description: input.description ?? '',
    imageId: input.imageId ?? null,
    displayOrder: input.displayOrder ?? 0,
    isActive: input.isActive ?? true
  });

  await recordAudit({
    actor,
    action: 'CATEGORY_CREATED',
    resourceType: 'CATEGORY',
    resourceId: String(category._id),
    summary: `Created category "${category.name}".`,
    ip
  });

  return Category.findById(category._id).populate('imageId').lean();
}

export async function updateCategory(
  id: string,
  input: {
    name?: string;
    slug?: string;
    description?: string;
    imageId?: string | null;
    displayOrder?: number;
    isActive?: boolean;
  },
  actor: IUser,
  ip?: string
) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw Errors.badRequest('Invalid category ID.');
  const category = await Category.findById(id);
  if (!category) throw Errors.notFound('Category not found.');

  if (input.isActive === false && category.isActive) {
    const deps = await getCategoryDependencies(id);
    if (deps.published > 0) {
      throw Errors.conflict(
        `Cannot deactivate "${category.name}" while ${deps.published} published product${deps.published === 1 ? '' : 's'} still depend on it. Reassign or unpublish those products first.`,
        'CATEGORY_HAS_PUBLISHED_PRODUCTS',
        { dependencies: deps }
      );
    }
  }

  const oldSlug = category.slug;
  if (input.slug && slugify(input.slug) !== category.slug) {
    const nextSlug = slugify(input.slug);
    const conflict = await Category.findOne({ slug: nextSlug, _id: { $ne: category._id } }).lean();
    if (conflict) {
      throw Errors.conflict('A category with this slug already exists.', 'DUPLICATE_SLUG', {
        fieldErrors: { slug: 'Slug is already in use.' }
      });
    }
    category.slug = nextSlug;
  }

  if (input.imageId !== undefined) {
    if (input.imageId === null) {
      category.imageId = null;
    } else {
      const img = await MediaAsset.findOne({ _id: input.imageId, status: 'READY' }).lean();
      if (!img) throw Errors.badRequest('Selected category image does not exist.');
      category.imageId = new mongoose.Types.ObjectId(input.imageId);
    }
  }

  if (input.name !== undefined) category.name = input.name;
  if (input.description !== undefined) category.description = input.description;
  if (input.displayOrder !== undefined) category.displayOrder = input.displayOrder;
  if (input.isActive !== undefined) category.isActive = input.isActive;

  await category.save();

  if (oldSlug !== category.slug) {
    await SlugRedirect.findOneAndUpdate(
      { entityType: 'CATEGORY', oldSlug },
      { $set: { newSlug: category.slug, entityId: category._id } },
      { upsert: true }
    );
    await SlugRedirect.deleteMany({ entityType: 'CATEGORY', oldSlug: category.slug });
  }

  await recordAudit({
    actor,
    action: 'CATEGORY_UPDATED',
    resourceType: 'CATEGORY',
    resourceId: String(category._id),
    summary: `Updated category "${category.name}".`,
    ip
  });

  return Category.findById(category._id).populate('imageId').lean();
}

export async function deleteCategory(id: string, reassignTo: string | undefined, actor: IUser, ip?: string) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw Errors.badRequest('Invalid category ID.');
  const category = await Category.findById(id);
  if (!category) throw Errors.notFound('Category not found.');

  const deps = await getCategoryDependencies(id);

  if (deps.total > 0) {
    if (!reassignTo) {
      throw Errors.conflict(
        `Cannot delete "${category.name}" because ${deps.total} product${deps.total === 1 ? '' : 's'} reference it. Select a replacement category to reassign them first.`,
        'CATEGORY_IN_USE',
        { dependencies: deps }
      );
    }
    if (reassignTo === id) {
      throw Errors.badRequest('Replacement category must be different from the category being deleted.');
    }
    const target = await Category.findById(reassignTo);
    if (!target) {
      throw Errors.notFound('Replacement category not found.');
    }
    if (deps.published > 0 && !target.isActive) {
      throw Errors.conflict(
        'Cannot reassign published products to an inactive category.',
        'TARGET_CATEGORY_INACTIVE'
      );
    }

    await runInTransaction(async (session) => {
      await Product.updateMany(
        { categoryId: category._id, status: { $ne: 'PURGED' } },
        { $set: { categoryId: target._id } },
        session ? { session } : undefined
      );
      await Category.deleteOne({ _id: category._id }, session ? { session } : undefined);
      await SlugRedirect.deleteMany(
        { entityType: 'CATEGORY', entityId: category._id },
        session ? { session } : undefined
      );
    });

    await recordAudit({
      actor,
      action: 'CATEGORY_DELETED',
      resourceType: 'CATEGORY',
      resourceId: String(category._id),
      summary: `Deleted category "${category.name}" and reassigned ${deps.total} product(s) to "${target.name}".`,
      metadata: { reassignedCount: deps.total, reassignTo: String(target._id) },
      ip
    });

    return { deletedId: id, reassignedCount: deps.total, reassignedTo: String(target._id) };
  }

  await Category.deleteOne({ _id: category._id });
  await SlugRedirect.deleteMany({ entityType: 'CATEGORY', entityId: category._id });

  await recordAudit({
    actor,
    action: 'CATEGORY_DELETED',
    resourceType: 'CATEGORY',
    resourceId: String(category._id),
    summary: `Deleted unused category "${category.name}".`,
    ip
  });

  return { deletedId: id, reassignedCount: 0, reassignedTo: null };
}
