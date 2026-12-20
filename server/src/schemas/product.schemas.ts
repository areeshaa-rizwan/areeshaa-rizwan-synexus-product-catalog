import { z } from 'zod';
import { isValidSlug } from '../utils/slug.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
export const objectIdSchema = z.string().regex(objectIdRegex, 'Invalid identifier.');

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine((v) => isValidSlug(v), 'Slug must contain only lowercase letters, numbers, and single hyphens.');

const specItemSchema = z
  .object({
    key: z.string().trim().min(1, 'Attribute name is required.').max(80),
    value: z.string().trim().min(1, 'Attribute value is required.').max(300),
    searchable: z.boolean().optional().default(true)
  })
  .strict();

const specificationsArraySchema = z
  .array(specItemSchema)
  .max(30, 'Maximum 30 specification attributes allowed per product.')
  .superRefine((items, ctx) => {
    const seen = new Set<string>();
    items.forEach((item, idx) => {
      const normalized = item.key.trim().toLowerCase();
      if (seen.has(normalized)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [idx, 'key'],
          message: `Duplicate specification key: "${item.key}".`
        });
      }
      seen.add(normalized);
    });
  });

const productImageInputSchema = z
  .object({
    assetId: objectIdSchema,
    altText: z.string().trim().max(300).optional().default(''),
    order: z.number().int().min(0).max(50).optional().default(0),
    isCover: z.boolean().optional().default(false)
  })
  .strict();

const baseProductSchema = z
  .object({
    title: z.string().trim().min(2, 'Title must be at least 2 characters.').max(150),
    slug: slugSchema.optional(),
    sku: z.string().trim().max(80).optional().nullable(),
    categoryId: objectIdSchema,
    description: z.string().trim().max(10000).optional().default(''),
    brand: z.string().trim().max(100).optional().default(''),
    specifications: specificationsArraySchema.optional().default([]),
    priceMode: z.enum(['FIXED', 'ON_REQUEST', 'HIDDEN']).default('ON_REQUEST'),
    priceAmountMinor: z.number().int().min(0).max(1_000_000_000_00).optional().nullable(),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, 'Currency must be a 3-letter ISO code.')
      .optional(),
    availability: z.enum(['AVAILABLE', 'UNAVAILABLE', 'ON_REQUEST']).default('AVAILABLE'),
    images: z.array(productImageInputSchema).max(10, 'Maximum 10 images per product.').optional().default([]),
    isFeatured: z.boolean().optional().default(false)
  })
  .strict();

export const createProductSchema = baseProductSchema.superRefine((data, ctx) => {
  if (data.priceMode === 'FIXED') {
    if (data.priceAmountMinor === null || data.priceAmountMinor === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['priceAmountMinor'],
        message: 'A non-negative price amount is required when price mode is Fixed.'
      });
    }
  }
});

export const updateProductSchema = baseProductSchema.partial().superRefine((data, ctx) => {
  if (data.priceMode === 'FIXED' && data.priceAmountMinor === null) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['priceAmountMinor'],
      message: 'A non-negative price amount is required when price mode is Fixed.'
    });
  }
});

export const bulkProductActionSchema = z
  .object({
    action: z.enum(['archive', 'unpublish']),
    ids: z
      .array(objectIdSchema)
      .min(1, 'Select at least one product.')
      .max(100, 'Maximum 100 products per bulk action.')
  })
  .strict();

export const publicProductQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().max(120).optional(),
  availability: z.enum(['AVAILABLE', 'UNAVAILABLE', 'ON_REQUEST']).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  sort: z.enum(['newest', 'name_asc', 'name_desc', 'price_asc', 'price_desc']).default('newest'),
  featured: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(24)
});

export const adminProductQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().max(120).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED', 'PURGED']).optional(),
  availability: z.enum(['AVAILABLE', 'UNAVAILABLE', 'ON_REQUEST']).optional(),
  featured: z
    .string()
    .optional()
    .transform((v) => (v === 'true' ? true : v === 'false' ? false : undefined)),
  sort: z.enum(['updated', 'newest', 'name_asc', 'name_desc']).default('updated'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24)
});
