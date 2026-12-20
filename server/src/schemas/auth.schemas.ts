import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters.')
  .max(128, 'Password cannot exceed 128 characters.')
  .regex(/[A-Za-z]/, 'Password must include at least one letter.')
  .regex(/[0-9]/, 'Password must include at least one number.');

export const loginSchema = z
  .object({
    email: z.string().trim().email('Please enter a valid email address.').max(180),
    password: z.string().min(1, 'Password is required.').max(128),
    totpCode: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'Verification code must be 6 digits.')
      .optional()
  })
  .strict();

export const forgotPasswordSchema = z
  .object({
    email: z.string().trim().email('Please enter a valid email address.').max(180)
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(16, 'Reset token is invalid.').max(256),
    password: passwordSchema
  })
  .strict();

export const acceptInviteSchema = z
  .object({
    token: z.string().trim().min(16, 'Invitation token is invalid.').max(256),
    name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(120).optional(),
    password: passwordSchema
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required.').max(128),
    newPassword: passwordSchema
  })
  .strict();

export const mfaCodeSchema = z
  .object({
    code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code from your authenticator app.')
  })
  .strict();

export const mfaDisableSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required.').max(128),
    code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code from your authenticator app.')
  })
  .strict();
