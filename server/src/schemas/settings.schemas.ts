import { z } from 'zod';
import { isSafeHttpUrl } from '../utils/url.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const optionalObjectId = z.string().regex(objectIdRegex).optional().nullable();
const optionalSafeUrl = z
  .string()
  .trim()
  .max(300)
  .refine((v) => !v || isSafeHttpUrl(v), 'URL must use http:// or https://')
  .optional();

export const updateSettingsSchema = z
  .object({
    businessName: z.string().trim().min(2).max(120).optional(),
    tagline: z.string().trim().max(200).optional(),
    logoAssetId: optionalObjectId,
    companyDescription: z.string().trim().max(2000).optional(),
    address: z.string().trim().max(400).optional(),
    phone: z.string().trim().max(60).optional(),
    publicEmail: z
      .string()
      .trim()
      .max(180)
      .refine((v) => !v || z.string().email().safeParse(v).success, 'Invalid email address.')
      .optional(),
    whatsappNumber: z
      .string()
      .trim()
      .max(40)
      .refine((v) => !v || /^\+?[0-9\s\-()]{7,25}$/.test(v), 'Invalid international WhatsApp number.')
      .optional(),
    businessHours: z.string().trim().max(300).optional(),
    socialLinks: z
      .object({
        linkedin: optionalSafeUrl,
        github: optionalSafeUrl,
        x: optionalSafeUrl,
        facebook: optionalSafeUrl,
        instagram: optionalSafeUrl,
        youtube: optionalSafeUrl
      })
      .strict()
      .optional(),
    homepageHeadline: z.string().trim().min(2).max(200).optional(),
    homepageSubheadline: z.string().trim().max(500).optional(),
    homepageBannerAssetId: optionalObjectId,
    featuredProductIds: z.array(z.string().regex(objectIdRegex)).max(12).optional(),
    aboutTitle: z.string().trim().min(2).max(180).optional(),
    aboutContent: z.string().trim().max(10000).optional(),
    contactIntro: z.string().trim().max(1000).optional(),
    defaultCurrency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, 'Currency must be a 3-letter ISO code.')
      .optional(),
    seoDefaultTitle: z.string().trim().min(2).max(160).optional(),
    seoTitleTemplate: z.string().trim().max(120).optional(),
    seoDefaultDescription: z.string().trim().max(320).optional(),
    seoSiteUrl: optionalSafeUrl,
    seoOgImageAssetId: optionalObjectId,
    captchaEnabled: z.boolean().optional(),
    captchaEscalationThreshold: z.number().int().min(1).max(100).optional()
  })
  .strict();
