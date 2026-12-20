import { z } from 'zod';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const createMediaIntentSchema = z
  .object({
    filename: z
      .string()
      .trim()
      .min(1, 'Filename is required.')
      .max(255)
      .refine(
        (f) => !/\.svgz?$/i.test(f),
        'SVG files are not permitted for security reasons. Upload JPEG, PNG, or WebP.'
      )
      .refine(
        (f) => !/^https?:\/\//i.test(f),
        'Remote image URLs are not accepted. Upload a local image file.'
      ),
    mimeType: z.enum(ALLOWED_MIME_TYPES, {
      errorMap: () => ({ message: 'Only JPEG, PNG, and WebP images are permitted.' })
    }),
    bytes: z
      .number()
      .int()
      .min(1, 'File cannot be empty.')
      .max(5 * 1024 * 1024, 'Image size must not exceed 5 MB.')
  })
  .strict();

export const completeMediaIntentSchema = z
  .object({
    defaultAltText: z.string().trim().max(300).optional().default('')
  })
  .strict();

export const updateMediaSchema = z
  .object({
    defaultAltText: z.string().trim().max(300)
  })
  .strict();

export const mediaQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24)
});
