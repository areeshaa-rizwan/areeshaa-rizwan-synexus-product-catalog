import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';

if (env.cloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true
  });
}

export interface SignedUploadParams {
  cloudName: string;
  apiKey: string;
  folder: string;
  publicId: string;
  timestamp: number;
  signature: string;
  allowedFormats: string;
  uploadUrl: string;
}

export const ALLOWED_IMAGE_FORMATS = ['jpg', 'jpeg', 'png', 'webp'] as const;
export const NORMALIZED_IMAGE_FORMATS = ['jpeg', 'png', 'webp'] as const;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMAGE_DIMENSION = 8000; // 8,000 px
export const MAX_IMAGES_PER_PRODUCT = 10;

export function normalizeImageFormat(fmt: string): 'jpeg' | 'png' | 'webp' | null {
  const lower = fmt.toLowerCase();
  if (lower === 'jpg' || lower === 'jpeg') return 'jpeg';
  if (lower === 'png') return 'png';
  if (lower === 'webp') return 'webp';
  return null;
}

export function isCloudinaryConfigured(): boolean {
  return env.cloudinaryConfigured;
}

export function createSignedUploadParams(publicId: string, folder = env.CLOUDINARY_FOLDER): SignedUploadParams {
  if (!env.cloudinaryConfigured) {
    throw new Error('Cloudinary is not configured.');
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const allowedFormats = 'jpg,jpeg,png,webp';
  const paramsToSign: Record<string, string | number> = {
    allowed_formats: allowedFormats,
    folder,
    overwrite: 'false',
    public_id: publicId,
    timestamp
  };
  const signature = cloudinary.utils.api_sign_request(paramsToSign, env.CLOUDINARY_API_SECRET);
  return {
    cloudName: env.CLOUDINARY_CLOUD_NAME,
    apiKey: env.CLOUDINARY_API_KEY,
    folder,
    publicId,
    timestamp,
    signature,
    allowedFormats,
    uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(env.CLOUDINARY_CLOUD_NAME)}/image/upload`
  };
}

export interface RemoteAssetMetadata {
  publicId: string;
  secureUrl: string;
  format: string;
  bytes: number;
  width: number;
  height: number;
  resourceType: string;
}

export async function fetchCloudinaryAsset(fullPublicId: string): Promise<RemoteAssetMetadata> {
  const resource = await cloudinary.api.resource(fullPublicId, { resource_type: 'image' });
  return {
    publicId: resource.public_id,
    secureUrl: resource.secure_url,
    format: resource.format,
    bytes: resource.bytes,
    width: resource.width,
    height: resource.height,
    resourceType: resource.resource_type
  };
}

export async function destroyCloudinaryAsset(fullPublicId: string): Promise<{ result: string }> {
  const res = await cloudinary.uploader.destroy(fullPublicId, {
    resource_type: 'image',
    invalidate: true
  });
  return { result: res?.result ?? 'unknown' };
}

export { cloudinary };
