import { z } from 'zod';

export const inviteUserSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(120),
    email: z.string().trim().email('Valid email is required.').max(180),
    role: z.enum(['EDITOR', 'OWNER']).default('EDITOR')
  })
  .strict();

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    role: z.enum(['EDITOR', 'OWNER']).optional(),
    status: z.enum(['ACTIVE', 'DISABLED']).optional()
  })
  .strict();

const isoDateParam = z
  .string()
  .trim()
  .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid date format (expected YYYY-MM-DD or ISO timestamp).')
  .optional();

export const auditQuerySchema = z.object({
  action: z.string().trim().max(100).optional(),
  resourceType: z.string().trim().max(60).optional(),
  actor: z.string().trim().max(180).optional(),
  from: isoDateParam,
  to: isoDateParam,
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30)
});
