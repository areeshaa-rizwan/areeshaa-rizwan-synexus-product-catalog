import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Inquiry, Product, SiteSettings, type IUser, type InquiryStatus } from '../models/index.js';
import { hashIp } from '../utils/crypto.js';
import { Errors } from '../utils/errors.js';
import { escapeRegex } from '../utils/escapeHtml.js';
import { recordAudit } from './audit.service.js';
import { enqueueOutboxJob } from './outbox.service.js';

async function verifyTurnstileToken(token: string | undefined, remoteIp?: string): Promise<boolean> {
  if (!env.captchaConfigured) return true;
  if (!token) return false;
  try {
    const form = new URLSearchParams({
      secret: env.CAPTCHA_SECRET_KEY,
      response: token,
      ...(remoteIp ? { remoteip: remoteIp } : {})
    });
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: form
    });
    const data = (await res.json()) as { success?: boolean };
    return Boolean(data.success);
  } catch {
    return false;
  }
}

export async function submitPublicInquiry(input: {
  name: string;
  email?: string;
  phone?: string;
  productId?: string | null;
  message: string;
  privacyAccepted: boolean;
  idempotencyKey?: string;
  website?: string;
  captchaToken?: string;
  ip?: string;
}) {
  // Honeypot trap: pretend success quietly without storing spam
  if (input.website && input.website.trim().length > 0) {
    return {
      accepted: true,
      referenceId: 'received',
      duplicate: false
    };
  }

  const ipHash = hashIp(input.ip);
  const settings = await SiteSettings.findOne({ key: 'default' }).lean();
  const threshold = settings?.captchaEscalationThreshold ?? env.CAPTCHA_ESCALATION_THRESHOLD;

  // CAPTCHA escalation check when configured & recent submissions from same IP meet threshold
  if (env.captchaConfigured && settings?.captchaEnabled) {
    const recentCount = await Inquiry.countDocuments({
      sourceIpHash: ipHash,
      createdAt: { $gte: new Date(Date.now() - 60 * 60 * 1000) }
    });
    if (recentCount >= threshold) {
      const ok = await verifyTurnstileToken(input.captchaToken, input.ip);
      if (!ok) {
        throw Errors.badRequest(
          'Please complete the verification challenge before submitting another inquiry.',
          { captchaRequired: true },
          'CAPTCHA_REQUIRED'
        );
      }
    }
  }

  const idempotencyKey = input.idempotencyKey?.trim() || undefined;
  if (idempotencyKey) {
    const existing = await Inquiry.findOne({ idempotencyKey }).lean();
    if (existing) {
      return {
        accepted: true,
        referenceId: String(existing._id),
        duplicate: true
      };
    }
  }

  // Only allow referencing PUBLISHED products publicly
  let productRef: { id: mongoose.Types.ObjectId; title: string; slug: string } | null = null;
  if (input.productId) {
    const product = await Product.findOne({ _id: input.productId, status: 'PUBLISHED' }).lean();
    if (!product) {
      throw Errors.badRequest('The referenced product is not available for inquiries.');
    }
    productRef = { id: product._id, title: product.title, slug: product.slug };
  }

  let inquiry;
  try {
    inquiry = await Inquiry.create({
      name: input.name,
      email: input.email?.trim() || undefined,
      phone: input.phone?.trim() || undefined,
      productId: productRef?.id ?? null,
      productTitleSnapshot: productRef?.title ?? '',
      productSlugSnapshot: productRef?.slug ?? '',
      message: input.message,
      status: 'NEW',
      ...(idempotencyKey ? { idempotencyKey } : {}),
      privacyAcceptedAt: new Date(),
      sourceIpHash: ipHash
    });
  } catch (err: unknown) {
    // Handle race-condition duplicate idempotencyKey cleanly
    if (
      idempotencyKey &&
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code?: number }).code === 11000
    ) {
      const existing = await Inquiry.findOne({ idempotencyKey }).lean();
      if (existing) {
        return {
          accepted: true,
          referenceId: String(existing._id),
          duplicate: true
        };
      }
    }
    throw err;
  }

  // Async email notification via Outbox — failure here NEVER fails the saved inquiry
  const notifyTo = env.INQUIRY_NOTIFY_EMAIL || settings?.publicEmail || '';
  if (notifyTo) {
    await enqueueOutboxJob('INQUIRY_EMAIL', {
      to: notifyTo,
      subject: `New catalog inquiry${productRef ? `: ${productRef.title}` : ''}`,
      text: [
        `A new inquiry was submitted on ${settings?.businessName ?? 'Synexus Softwares'}.`,
        `Reference: ${String(inquiry._id)}`,
        `Name: ${inquiry.name}`,
        inquiry.email ? `Email: ${inquiry.email}` : '',
        inquiry.phone ? `Phone: ${inquiry.phone}` : '',
        productRef ? `Product: ${productRef.title}` : '',
        '',
        'Message:',
        inquiry.message
      ]
        .filter(Boolean)
        .join('\n')
    }).catch(() => undefined);
  }

  return {
    accepted: true,
    referenceId: String(inquiry._id),
    duplicate: false
  };
}

export async function listAdminInquiries(query: {
  q?: string;
  status?: InquiryStatus;
  page: number;
  limit: number;
}) {
  const filter: Record<string, unknown> = {};
  if (query.status) filter.status = query.status;
  if (query.q && query.q.trim()) {
    const rx = new RegExp(escapeRegex(query.q.trim()), 'i');
    filter.$or = [
      { name: rx },
      { email: rx },
      { phone: rx },
      { productTitleSnapshot: rx },
      { message: rx }
    ];
  }

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    Inquiry.find(filter).sort({ createdAt: -1 }).skip(skip).limit(query.limit).lean(),
    Inquiry.countDocuments(filter)
  ]);

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit))
    }
  };
}

export async function updateAdminInquiry(
  id: string,
  input: { status?: InquiryStatus; internalNote?: string },
  actor: IUser,
  ip?: string
) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw Errors.badRequest('Invalid inquiry ID.');
  const inquiry = await Inquiry.findById(id);
  if (!inquiry) throw Errors.notFound('Inquiry not found.');

  const changes: string[] = [];
  if (input.status && input.status !== inquiry.status) {
    changes.push(`status ${inquiry.status} → ${input.status}`);
    inquiry.status = input.status;
  }
  if (input.internalNote && input.internalNote.trim()) {
    inquiry.internalNotes.push({
      _id: new mongoose.Types.ObjectId(),
      body: input.internalNote.trim(),
      authorId: actor._id,
      authorName: actor.name,
      createdAt: new Date()
    });
    changes.push('added internal note');
  }

  await inquiry.save();

  if (changes.length > 0) {
    await recordAudit({
      actor,
      action: 'INQUIRY_UPDATED',
      resourceType: 'INQUIRY',
      resourceId: String(inquiry._id),
      summary: `Updated inquiry (${changes.join(', ')}).`,
      ip
    });
  }

  return inquiry;
}

export async function deleteAdminInquiry(id: string, actor: IUser, ip?: string) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw Errors.badRequest('Invalid inquiry ID.');
  const inquiry = await Inquiry.findById(id);
  if (!inquiry) throw Errors.notFound('Inquiry not found.');
  await Inquiry.deleteOne({ _id: inquiry._id });

  await recordAudit({
    actor,
    action: 'INQUIRY_DELETED',
    resourceType: 'INQUIRY',
    resourceId: id,
    summary: 'Deleted inquiry record.',
    ip
  });

  return { deletedId: id };
}
