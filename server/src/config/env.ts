import crypto from 'crypto';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/synexus_catalog'),
  SESSION_SECRET: z.string().optional(),
  MFA_ENCRYPTION_KEY: z.string().optional(),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  PUBLIC_SITE_URL: z.string().default('http://localhost:5173'),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => (v === undefined ? undefined : v.toLowerCase() === 'true')),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  REQUIRE_OWNER_MFA: z
    .string()
    .optional()
    .transform((v) => v?.toLowerCase() === 'true'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(12),
  SESSION_IDLE_MINUTES: z.coerce.number().int().min(5).max(1440).default(30),
  INQUIRY_RETENTION_DAYS: z.coerce.number().int().min(1).max(3650).default(180),
  AUDIT_RETENTION_DAYS: z.coerce.number().int().min(30).max(3650).default(365),
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),

  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
  CLOUDINARY_FOLDER: z.string().optional().default('synexus-catalog'),

  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_SECURE: z
    .string()
    .optional()
    .transform((v) => v?.toLowerCase() === 'true'),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  SMTP_FROM: z.string().optional().default(''),
  INQUIRY_NOTIFY_EMAIL: z.string().optional().default(''),

  CAPTCHA_PROVIDER: z.enum(['none', 'turnstile']).default('none'),
  CAPTCHA_SECRET_KEY: z.string().optional().default(''),
  CAPTCHA_ESCALATION_THRESHOLD: z.coerce.number().int().min(1).max(100).default(3)
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const raw = parsed.data;

const isProduction = raw.NODE_ENV === 'production';

if (isProduction) {
  if (!raw.SESSION_SECRET || raw.SESSION_SECRET.length < 32) {
    throw new Error('SESSION_SECRET must be set to at least 32 characters in production.');
  }
  if (!raw.MFA_ENCRYPTION_KEY || !/^[0-9a-fA-F]{64}$/.test(raw.MFA_ENCRYPTION_KEY)) {
    throw new Error('MFA_ENCRYPTION_KEY must be a 64-character hex string in production.');
  }
}

const sessionSecret = raw.SESSION_SECRET && raw.SESSION_SECRET.length >= 16
  ? raw.SESSION_SECRET
  : crypto.randomBytes(32).toString('hex');

const mfaEncryptionKey =
  raw.MFA_ENCRYPTION_KEY && /^[0-9a-fA-F]{64}$/.test(raw.MFA_ENCRYPTION_KEY)
    ? raw.MFA_ENCRYPTION_KEY
    : crypto.createHash('sha256').update(`mfa-dev-key:${sessionSecret}`).digest('hex');

export const env = {
  ...raw,
  isProduction,
  isTest: raw.NODE_ENV === 'test',
  sessionSecret,
  mfaEncryptionKey,
  cookieSecure: raw.COOKIE_SECURE ?? isProduction,
  cloudinaryConfigured: Boolean(
    raw.CLOUDINARY_CLOUD_NAME && raw.CLOUDINARY_API_KEY && raw.CLOUDINARY_API_SECRET
  ),
  smtpConfigured: Boolean(raw.SMTP_HOST && raw.SMTP_FROM),
  captchaConfigured: raw.CAPTCHA_PROVIDER === 'turnstile' && Boolean(raw.CAPTCHA_SECRET_KEY),
  clientOrigins: raw.CLIENT_ORIGIN.split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  publicSiteUrl: raw.PUBLIC_SITE_URL.replace(/\/+$/, '')
};
