import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const createInquirySchema = z
  .object({
    name: z.string().trim().min(2, 'Please enter your name.').max(120),
    email: z
      .string()
      .trim()
      .email('Please enter a valid email address.')
      .max(180)
      .optional()
      .or(z.literal('')),
    phone: z
      .string()
      .trim()
      .min(6, 'Please enter a valid phone number.')
      .max(50)
      .optional()
      .or(z.literal('')),
    productId: z.string().regex(objectIdRegex, 'Invalid product reference.').optional().nullable(),
    message: z
      .string()
      .trim()
      .min(5, 'Please share a brief message (at least 5 characters).')
      .max(4000),
    privacyAccepted: z.boolean().refine((v) => v === true, {
      message: 'Please acknowledge the privacy notice before submitting.'
    }),
    idempotencyKey: z.string().trim().min(8).max(128).optional(),
    // Honeypot field - should remain empty for human visitors
    website: z.string().max(200).optional().default(''),
    captchaToken: z.string().max(4096).optional()
  })
  .strict()
  .superRefine((data, ctx) => {
    const hasEmail = Boolean(data.email && data.email.trim().length > 0);
    const hasPhone = Boolean(data.phone && data.phone.trim().length > 0);
    if (!hasEmail && !hasPhone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['email'],
        message: 'Please provide at least an email address or a phone number.'
      });
    }
  });

export const adminInquiryQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum(['NEW', 'IN_PROGRESS', 'RESOLVED', 'SPAM']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(24)
});

export const updateInquirySchema = z
  .object({
    status: z.enum(['NEW', 'IN_PROGRESS', 'RESOLVED', 'SPAM']).optional(),
    internalNote: z.string().trim().min(1).max(2000).optional()
  })
  .strict();
