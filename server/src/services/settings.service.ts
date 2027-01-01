import mongoose from 'mongoose';
import { MediaAsset, Product, SiteSettings, type IUser } from '../models/index.js';
import { Errors } from '../utils/errors.js';
import { toPublicMediaDTO, toPublicSiteSettingsDTO } from '../utils/projections.js';
import { recordAudit } from './audit.service.js';
import { getAssetMap } from './media.service.js';
import { getFeaturedOrFallbackProducts } from './product.service.js';

export async function getOrCreateSettings() {
  let settings = await SiteSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await SiteSettings.create({ key: 'default' });
  }
  return settings;
}

export async function getPublicSitePayload() {
  const settings = await getOrCreateSettings();
  const assetMap = await getAssetMap([
    settings.logoAssetId,
    settings.homepageBannerAssetId,
    settings.seoOgImageAssetId
  ]);

  const featuredProducts = await getFeaturedOrFallbackProducts(
    settings.featuredProductIds ?? [],
    12
  );

  return toPublicSiteSettingsDTO(
    settings.toObject(),
    {
      logo: settings.logoAssetId ? toPublicMediaDTO(assetMap.get(String(settings.logoAssetId))) : null,
      banner: settings.homepageBannerAssetId
        ? toPublicMediaDTO(assetMap.get(String(settings.homepageBannerAssetId)))
        : null,
      ogImage: settings.seoOgImageAssetId
        ? toPublicMediaDTO(assetMap.get(String(settings.seoOgImageAssetId)))
        : null
    },
    featuredProducts
  );
}

export async function getAdminSettingsPayload() {
  const settings = await getOrCreateSettings();
  const assetMap = await getAssetMap([
    settings.logoAssetId,
    settings.homepageBannerAssetId,
    settings.seoOgImageAssetId
  ]);

  const obj = settings.toObject();
  return {
    ...obj,
    id: String(obj._id),
    logoAssetId: obj.logoAssetId ? String(obj.logoAssetId) : null,
    logo: obj.logoAssetId ? toPublicMediaDTO(assetMap.get(String(obj.logoAssetId))) : null,
    homepageBannerAssetId: obj.homepageBannerAssetId ? String(obj.homepageBannerAssetId) : null,
    homepageBanner: obj.homepageBannerAssetId
      ? toPublicMediaDTO(assetMap.get(String(obj.homepageBannerAssetId)))
      : null,
    seoOgImageAssetId: obj.seoOgImageAssetId ? String(obj.seoOgImageAssetId) : null,
    seoOgImage: obj.seoOgImageAssetId
      ? toPublicMediaDTO(assetMap.get(String(obj.seoOgImageAssetId)))
      : null,
    featuredProductIds: (obj.featuredProductIds ?? []).map((id) => String(id))
  };
}

export async function updateSettings(
  input: Record<string, unknown>,
  actor: IUser,
  ip?: string
) {
  const settings = await getOrCreateSettings();

  for (const field of ['logoAssetId', 'homepageBannerAssetId', 'seoOgImageAssetId'] as const) {
    if (field in input) {
      const val = input[field] as string | null | undefined;
      if (val) {
        const asset = await MediaAsset.findOne({ _id: val, status: 'READY' }).lean();
        if (!asset) throw Errors.badRequest(`Selected image for ${field} is not available.`);
        settings.set(field, new mongoose.Types.ObjectId(val));
      } else {
        settings.set(field, null);
      }
    }
  }

  if ('featuredProductIds' in input && Array.isArray(input.featuredProductIds)) {
    const ids = input.featuredProductIds as string[];
    const validProducts = await Product.find({
      _id: { $in: ids },
      status: 'PUBLISHED'
    })
      .select('_id')
      .lean();
    const validSet = new Set(validProducts.map((p) => String(p._id)));
    settings.featuredProductIds = ids
      .filter((id) => validSet.has(id))
      .map((id) => new mongoose.Types.ObjectId(id));
  }

  const directFields = [
    'businessName',
    'tagline',
    'companyDescription',
    'address',
    'phone',
    'publicEmail',
    'whatsappNumber',
    'businessHours',
    'homepageHeadline',
    'homepageSubheadline',
    'aboutTitle',
    'aboutContent',
    'contactIntro',
    'defaultCurrency',
    'seoDefaultTitle',
    'seoTitleTemplate',
    'seoDefaultDescription',
    'seoSiteUrl',
    'captchaEnabled',
    'captchaEscalationThreshold'
  ] as const;

  for (const field of directFields) {
    if (field in input && input[field] !== undefined) {
      settings.set(field, input[field]);
    }
  }

  if ('socialLinks' in input && input.socialLinks && typeof input.socialLinks === 'object') {
    const existing = settings.socialLinks ?? {};
    const incoming = input.socialLinks as Record<string, string | undefined>;
    settings.socialLinks = {
      linkedin: incoming.linkedin ?? existing.linkedin ?? '',
      github: incoming.github ?? existing.github ?? '',
      x: incoming.x ?? existing.x ?? '',
      facebook: incoming.facebook ?? existing.facebook ?? '',
      instagram: incoming.instagram ?? existing.instagram ?? '',
      youtube: incoming.youtube ?? existing.youtube ?? ''
    };
  }

  settings.updatedBy = actor._id;
  await settings.save();

  await recordAudit({
    actor,
    action: 'SETTINGS_UPDATED',
    resourceType: 'SETTINGS',
    resourceId: String(settings._id),
    summary: 'Updated business site settings.',
    metadata: { updatedKeys: Object.keys(input) },
    ip
  });

  return getAdminSettingsPayload();
}
