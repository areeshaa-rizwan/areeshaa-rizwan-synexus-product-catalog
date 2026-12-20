import { z } from 'zod';
import { isValidSlug } from '../utils/slug.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const createCategorySchema = z
  .object({
    name: z.string().trim().min(2, 'Category name must be at least 2 characters.').max(100),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .refine((v) => isValidSlug(v), 'Slug must contain only lowercase letters, numbers, and hyphens.')
      .optional(),
    description: z.string().trim().max(1000).optional().default(''),
    imageId: z.string().regex(objectIdRegex, 'Invalid image ID.').optional().nullable(),
    displayOrder: z.number().int().min(0).max(10000).optional().default(0),
    isActive: z.boolean().optional().default(true)
  })
  .strict();

export const updateCategorySchema = createCategorySchema.partial();

export const deleteCategoryQuerySchema = z.object({
  reassignTo: z.string().regex(objectIdRegex, 'Invalid reassignment category ID.').optional()
});
