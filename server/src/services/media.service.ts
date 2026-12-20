import crypto from 'crypto';
import mongoose from 'mongoose';
import {
  MAX_IMAGE_BYTES,
  MAX_IMAGE_DIMENSION,
  createSignedUploadParams,
  fetchCloudinaryAsset,
  isCloudinaryConfigured,
  normalizeImageFormat
} from '../config/cloudinary.js';
import { env } from '../config/env.js';
import {
  Category,
  MediaAsset,
  MediaUploadIntent,
  Product,
  SiteSettings,
  type IMediaAsset,
  type IUser
} from '../models/index.js';
import { Errors } from '../utils/errors.js';
import { escapeRegex } from '../utils/escapeHtml.js';
import { recordAudit } from './audit.service.js';
import { enqueueOutboxJob } from './outbox.service.js';

export async function getAssetMap(assetIds: Array<string | mongoose.Types.ObjectId | null | undefined>) {
  const uniqueIds = Array.from(
    new Set(
      assetIds
        .filter((id): id is string | mongoose.Types.ObjectId => Boolean(id))
        .map((id) => String(id))
        .filter((id) => mongoose.Types.ObjectId.isValid(id))
    )
  );
  const map = new Map<string, Record<string, any>>();
  if (uniqueIds.length === 0) return map;
  const assets = await MediaAsset.find({ _id: { $in: uniqueIds }, status: { $ne: 'DELETED' } }).lean();
  for (const a of assets) {
    map.set(String(a._id), a as Record<string, any>);
  }
  return map;
}

export async function countMediaReferences(assetId: string): Promise<number> {
  const oid = new mongoose.Types.ObjectId(assetId);
  const [productRefs, categoryRefs, settingsRefs] = await Promise.all([
    Product.countDocuments({ 'images.assetId': oid, status: { $ne: 'PURGED' } }),
    Category.countDocuments({ imageId: oid }),
    SiteSettings.countDocuments({
      $or: [{ logoAssetId: oid }, { homepageBannerAssetId: oid }, { seoOgImageAssetId: oid }]
    })
  ]);
  return productRefs + categoryRefs + settingsRefs;
}

export async function createUploadIntent(
  input: { filename: string; mimeType: string; bytes: number },
  actor: IUser,
  ip?: string
) {
  if (!isCloudinaryConfigured()) {
    throw Errors.serviceUnavailable(
      'Cloudinary credentials are not configured on the server. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to enable live image uploads.',
      'CLOUDINARY_NOT_CONFIGURED'
    );
  }

  if (/\.svgz?$/i.test(input.filename)) {
    throw Errors.badRequest('SVG files are not permitted for security reasons.');
  }
  if (/^https?:\/\//i.test(input.filename)) {
    throw Errors.badRequest('Remote image URLs are not permitted.');
  }
  if (input.bytes > MAX_IMAGE_BYTES) {
    throw Errors.badRequest('Image size exceeds the 5 MB maximum limit.');
  }

  const publicId = `asset_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
  const folder = env.CLOUDINARY_FOLDER;
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 min

  const intent = await MediaUploadIntent.create({
    publicId,
    folder,
    originalFilename: input.filename,
    allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
    maxBytes: MAX_IMAGE_BYTES,
    status: 'PENDING',
    createdBy: actor._id,
    expiresAt
  });

  const signed = createSignedUploadParams(publicId, folder);

  await recordAudit({
    actor,
    action: 'MEDIA_INTENT_CREATED',
    resourceType: 'MEDIA',
    resourceId: String(intent._id),
    summary: `Created signed upload intent for ${input.filename}.`,
    ip
  });

  return {
    intentId: String(intent._id),
    expiresAt: expiresAt.toISOString(),
    upload: signed
  };
}

export async function completeUploadIntent(
  intentId: string,
  defaultAltText: string,
  actor: IUser,
  ip?: string,
  remoteFetcher = fetchCloudinaryAsset
) {
  if (!mongoose.Types.ObjectId.isValid(intentId)) {
    throw Errors.badRequest('Invalid upload intent identifier.');
  }
  const intent = await MediaUploadIntent.findById(intentId);
  if (!intent) {
    throw Errors.notFound('Upload intent not found.');
  }
  if (intent.status === 'COMPLETED' && intent.assetId) {
    const existing = await MediaAsset.findById(intent.assetId);
    if (existing) return existing;
  }
  if (intent.status !== 'PENDING') {
    throw Errors.conflict(`Upload intent is already ${intent.status.toLowerCase()}.`);
  }
  if (intent.expiresAt.getTime() < Date.now()) {
    intent.status = 'EXPIRED';
    await intent.save();
    throw Errors.conflict('Upload intent has expired. Please start a new upload.');
  }

  const fullPublicId = `${intent.folder}/${intent.publicId}`;
  let meta;
  try {
    meta = await remoteFetcher(fullPublicId);
  } catch {
    throw Errors.badRequest(
      'Uploaded file could not be verified on Cloudinary. Ensure the upload completed before calling complete.'
    );
  }

  // Strictly verify format, size, and dimensions
  const normalizedFormat = normalizeImageFormat(meta.format);
  if (!normalizedFormat || meta.resourceType !== 'image') {
    intent.status = 'REJECTED';
    intent.rejectionReason = `Disallowed format: ${meta.format}`;
    await intent.save();
    await enqueueOutboxJob('CLOUDINARY_DELETE', { publicId: meta.publicId });
    throw Errors.badRequest('Only JPEG, PNG, and WebP images are permitted. The uploaded file was rejected.');
  }

  if (meta.bytes > MAX_IMAGE_BYTES) {
    intent.status = 'REJECTED';
    intent.rejectionReason = `File too large: ${meta.bytes} bytes`;
    await intent.save();
    await enqueueOutboxJob('CLOUDINARY_DELETE', { publicId: meta.publicId });
    throw Errors.badRequest('Uploaded image exceeds the 5 MB maximum limit and was rejected.');
  }

  if (meta.width > MAX_IMAGE_DIMENSION || meta.height > MAX_IMAGE_DIMENSION) {
    intent.status = 'REJECTED';
    intent.rejectionReason = `Dimensions exceeded: ${meta.width}x${meta.height}`;
    await intent.save();
    await enqueueOutboxJob('CLOUDINARY_DELETE', { publicId: meta.publicId });
    throw Errors.badRequest('Image dimensions must not exceed 8,000 × 8,000 pixels.');
  }

  const asset = await MediaAsset.create({
    provider: 'cloudinary',
    publicId: meta.publicId,
    secureUrl: meta.secureUrl,
    format: normalizedFormat,
    bytes: meta.bytes,
    width: meta.width,
    height: meta.height,
    originalFilename: intent.originalFilename,
    defaultAltText: defaultAltText.trim(),
    status: 'READY',
    uploadedBy: actor._id
  });

  intent.status = 'COMPLETED';
  intent.assetId = asset._id;
  await intent.save();

  await recordAudit({
    actor,
    action: 'MEDIA_UPLOADED',
    resourceType: 'MEDIA',
    resourceId: String(asset._id),
    summary: `Verified and saved media asset (${asset.format}, ${asset.width}x${asset.height}).`,
    ip
  });

  return asset;
}

export async function listMediaAssets(query: { q?: string; page: number; limit: number }) {
  const filter: Record<string, unknown> = { status: { $ne: 'DELETED' } };
  if (query.q) {
    const rx = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = [{ originalFilename: rx }, { defaultAltText: rx }, { publicId: rx }];
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    MediaAsset.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit).lean(),
    MediaAsset.countDocuments(filter)
  ]);

  const enriched = await Promise.all(
    items.map(async (item) => ({
      asset: item,
      referenceCount: await countMediaReferences(String(item._id))
    }))
  );

  return {
    items: enriched,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit))
    }
  };
}

export async function updateMediaAltText(id: string, defaultAltText: string, actor: IUser, ip?: string) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw Errors.badRequest('Invalid media ID.');
  const asset = await MediaAsset.findOneAndUpdate(
    { _id: id, status: { $ne: 'DELETED' } },
    { $set: { defaultAltText: defaultAltText.trim() } },
    { new: true }
  );
  if (!asset) throw Errors.notFound('Media asset not found.');

  await recordAudit({
    actor,
    action: 'MEDIA_UPDATED',
    resourceType: 'MEDIA',
    resourceId: String(asset._id),
    summary: 'Updated default alt text for media asset.',
    ip
  });
  return asset;
}

export async function deleteMediaAsset(id: string, actor: IUser, ip?: string) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw Errors.badRequest('Invalid media ID.');
  const asset = await MediaAsset.findOne({ _id: id, status: { $ne: 'DELETED' } });
  if (!asset) throw Errors.notFound('Media asset not found.');

  const refs = await countMediaReferences(id);
  if (refs > 0) {
    throw Errors.conflict(
      `This image is still referenced by ${refs} item${refs === 1 ? '' : 's'} (products, categories, or site settings). Remove those references before deleting it.`,
      'MEDIA_IN_USE',
      { referenceCount: refs }
    );
  }

  if (asset.provider === 'cloudinary') {
    asset.status = 'PENDING_DELETE';
    await asset.save();
    await enqueueOutboxJob('CLOUDINARY_DELETE', {
      assetId: String(asset._id),
      publicId: asset.publicId
    });
  } else {
    asset.status = 'DELETED';
    await asset.save();
  }

  await recordAudit({
    actor,
    action: 'MEDIA_DELETED',
    resourceType: 'MEDIA',
    resourceId: String(asset._id),
    summary: `Queued deletion of media asset ${asset.publicId}.`,
    ip
  });

  return { id: String(asset._id), status: asset.status };
}
