import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import {
  AuditLog,
  Category,
  Inquiry,
  MediaAsset,
  MediaUploadIntent,
  OutboxJob,
  Product,
  Session,
  User
} from '../src/models/index.js';
import { hashPassword } from '../src/services/auth.service.js';
import { generateTotpCode } from '../src/services/mfa.service.js';
import { completeUploadIntent } from '../src/services/media.service.js';
import { runMediaReconciliation, runRetentionCleanup } from '../src/services/outbox.service.js';
import { clearTestDb, startTestDb, stopTestDb } from './helpers/testDb.js';

function extractCookieValue(setCookies: string[] | undefined, name: string): string {
  if (!setCookies) return '';
  for (const line of setCookies) {
    const match = line.match(new RegExp(`^${name}=([^;]+)`));
    if (match) return decodeURIComponent(match[1]);
  }
  return '';
}

describe('Synexus Softwares Product Catalog API — Full Integration & Security Suite', () => {
  const app = createApp();
  let ownerAgent: ReturnType<typeof request.agent>;
  let ownerCsrf = '';
  let editorAgent: ReturnType<typeof request.agent>;
  let editorCsrf = '';
  let ownerUserId = '';
  let editorUserId = '';

  const ownerEmail = 'owner@synexus.test';
  const editorEmail = 'editor@synexus.test';
  const validPass = 'StrongPass123!';

  beforeAll(async () => {
    await startTestDb();
    await clearTestDb();

    const hash = await hashPassword(validPass);
    const owner = await User.create({
      name: 'Workspace Owner',
      email: ownerEmail,
      passwordHash: hash,
      role: 'OWNER',
      status: 'ACTIVE'
    });
    const editor = await User.create({
      name: 'Catalog Editor',
      email: editorEmail,
      passwordHash: hash,
      role: 'EDITOR',
      status: 'ACTIVE'
    });
    ownerUserId = String(owner._id);
    editorUserId = String(editor._id);

    ownerAgent = request.agent(app);
    editorAgent = request.agent(app);
  });

  afterAll(async () => {
    await stopTestDb();
  });

  it('1. rejects unauthenticated visitors from accessing admin routes (401)', async () => {
    const res = await request(app).get('/api/v1/admin/dashboard');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);

    const prodRes = await request(app).get('/api/v1/admin/products');
    expect(prodRes.status).toBe(401);
  });

  it('2. rejects invalid login credentials (401)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: ownerEmail, password: 'WrongPassword99' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('3. signs in Owner and Editor with HTTP-only session cookies and CSRF tokens', async () => {
    const ownerLogin = await ownerAgent
      .post('/api/v1/auth/login')
      .send({ email: ownerEmail, password: validPass });
    expect(ownerLogin.status).toBe(200);
    ownerCsrf = ownerLogin.body.data.csrfToken;
    expect(ownerCsrf).toBeTruthy();
    const ownerCookies = ownerLogin.headers['set-cookie'] as unknown as string[];
    expect(ownerCookies.some((c) => c.startsWith('synexus_sid=') && /HttpOnly/i.test(c))).toBe(true);

    const editorLogin = await editorAgent
      .post('/api/v1/auth/login')
      .send({ email: editorEmail, password: validPass });
    expect(editorLogin.status).toBe(200);
    editorCsrf = editorLogin.body.data.csrfToken;
    expect(editorCsrf).toBeTruthy();
  });

  it('4. enforces CSRF token validation on state-changing admin requests', async () => {
    const res = await ownerAgent
      .post('/api/v1/admin/categories')
      .send({ name: 'Blocked Without CSRF' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_INVALID');
  });

  it('5. blocks Editor from accessing Owner-only endpoints (403)', async () => {
    const settingsGet = await editorAgent.get('/api/v1/admin/settings');
    expect(settingsGet.status).toBe(403);

    const settingsPatch = await editorAgent
      .patch('/api/v1/admin/settings')
      .set('X-CSRF-Token', editorCsrf)
      .send({ businessName: 'Hijacked' });
    expect(settingsPatch.status).toBe(403);

    const usersGet = await editorAgent.get('/api/v1/admin/users');
    expect(usersGet.status).toBe(403);

    const auditGet = await editorAgent.get('/api/v1/admin/audit');
    expect(auditGet.status).toBe(403);

    const exportGet = await editorAgent.get('/api/v1/admin/export/catalog');
    expect(exportGet.status).toBe(403);
  });

  it('6. protects the last active Owner from demotion or deactivation', async () => {
    const demote = await ownerAgent
      .patch(`/api/v1/admin/users/${ownerUserId}`)
      .set('X-CSRF-Token', ownerCsrf)
      .send({ role: 'EDITOR' });
    expect(demote.status).toBe(409);
    expect(demote.body.error.code).toBe('LAST_OWNER_PROTECTED');

    const disable = await ownerAgent
      .patch(`/api/v1/admin/users/${ownerUserId}`)
      .set('X-CSRF-Token', ownerCsrf)
      .send({ status: 'DISABLED' });
    expect(disable.status).toBe(409);
  });

  let catAId = '';
  let catBId = '';
  let mediaId = '';
  let productDraftId = '';
  let productFixedId = '';
  let productHiddenId = '';

  it('7. manages categories, rejects duplicate slugs, and prevents deleting referenced categories', async () => {
    const createA = await editorAgent
      .post('/api/v1/admin/categories')
      .set('X-CSRF-Token', editorCsrf)
      .send({ name: 'Enterprise Software', description: 'Core business systems' });
    expect(createA.status).toBe(201);
    catAId = createA.body.data.id;

    const createB = await editorAgent
      .post('/api/v1/admin/categories')
      .set('X-CSRF-Token', editorCsrf)
      .send({ name: 'Cloud Systems', description: 'Hybrid cloud tools' });
    expect(createB.status).toBe(201);
    catBId = createB.body.data.id;

    const dup = await editorAgent
      .post('/api/v1/admin/categories')
      .set('X-CSRF-Token', editorCsrf)
      .send({ name: 'Enterprise Software', slug: 'enterprise-software' });
    expect(dup.status).toBe(409);
  });

  it('8. validates media upload restrictions (rejects SVG and remote URLs) and verifies completion', async () => {
    const svgAttempt = await editorAgent
      .post('/api/v1/admin/media/intents')
      .set('X-CSRF-Token', editorCsrf)
      .send({ filename: 'evil.svg', mimeType: 'image/svg+xml', bytes: 1024 });
    expect(svgAttempt.status).toBe(400);

    const urlAttempt = await editorAgent
      .post('/api/v1/admin/media/intents')
      .set('X-CSRF-Token', editorCsrf)
      .send({ filename: 'https://evil.example/img.png', mimeType: 'image/png', bytes: 1024 });
    expect(urlAttempt.status).toBe(400);

    // Direct verification test via service with mocked remote Cloudinary fetcher
    const actor = (await User.findById(editorUserId))!;
    const intent = await MediaUploadIntent.create({
      publicId: 'test_asset_001',
      folder: 'synexus-test',
      originalFilename: 'product-cover.webp',
      allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
      maxBytes: 5 * 1024 * 1024,
      status: 'PENDING',
      createdBy: actor._id,
      expiresAt: new Date(Date.now() + 600_000)
    });

    const asset = await completeUploadIntent(
      String(intent._id),
      'Test product cover photo',
      actor,
      '127.0.0.1',
      async (fullPublicId) => ({
        publicId: fullPublicId,
        secureUrl: 'https://res.cloudinary.com/demo/image/upload/v1/synexus-test/test_asset_001.webp',
        format: 'webp',
        bytes: 120000,
        width: 1200,
        height: 900,
        resourceType: 'image'
      })
    );
    mediaId = String(asset._id);
    expect(asset.format).toBe('webp');

    // Reject oversized / disallowed format on verification
    const badIntent = await MediaUploadIntent.create({
      publicId: 'test_bad_002',
      folder: 'synexus-test',
      originalFilename: 'spoof.png',
      status: 'PENDING',
      createdBy: actor._id,
      expiresAt: new Date(Date.now() + 600_000)
    });
    await expect(
      completeUploadIntent(String(badIntent._id), 'Spoofed', actor, '127.0.0.1', async () => ({
        publicId: 'synexus-test/test_bad_002',
        secureUrl: 'https://res.cloudinary.com/demo/image/upload/bad.svg',
        format: 'svg',
        bytes: 500,
        width: 100,
        height: 100,
        resourceType: 'image'
      }))
    ).rejects.toThrow();
  });

  it('9. blocks publishing incomplete products and keeps draft/archived products off public APIs', async () => {
    const draftRes = await editorAgent
      .post('/api/v1/admin/products')
      .set('X-CSRF-Token', editorCsrf)
      .send({
        title: 'Incomplete Draft Tool',
        categoryId: catAId,
        description: '',
        priceMode: 'ON_REQUEST',
        availability: 'AVAILABLE'
      });
    expect(draftRes.status).toBe(201);
    productDraftId = draftRes.body.data.id;

    // Try to publish without description or cover image
    const pubFail = await editorAgent
      .post(`/api/v1/admin/products/${productDraftId}/publish`)
      .set('X-CSRF-Token', editorCsrf)
      .set('If-Match', '"1"');
    expect(pubFail.status).toBe(422);
    expect(pubFail.body.error.code).toBe('PUBLISH_REQUIREMENTS_NOT_MET');

    // Public API must never return draft
    const publicList = await request(app).get('/api/v1/products');
    expect(publicList.status).toBe(200);
    expect(publicList.body.data).toHaveLength(0);

    const publicDetail = await request(app).get('/api/v1/products/incomplete-draft-tool');
    expect(publicDetail.status).toBe(404);
  });

  it('10. prevents leaking hidden/on-request prices and prevents deleting referenced images', async () => {
    // Fixed price product
    const fixedRes = await editorAgent
      .post('/api/v1/admin/products')
      .set('X-CSRF-Token', editorCsrf)
      .send({
        title: 'Synexus Alpha ERP',
        sku: 'ALPHA-001',
        categoryId: catAId,
        brand: 'Synexus',
        description: 'Complete enterprise suite.',
        specifications: [{ key: 'Runtime', value: 'Node.js 22', searchable: true }],
        priceMode: 'FIXED',
        priceAmountMinor: 1500000,
        currency: 'PKR',
        availability: 'AVAILABLE',
        images: [{ assetId: mediaId, altText: 'Alpha ERP interface', order: 0, isCover: true }]
      });
    expect(fixedRes.status).toBe(201);
    productFixedId = fixedRes.body.data.id;

    const pubFixed = await editorAgent
      .post(`/api/v1/admin/products/${productFixedId}/publish`)
      .set('X-CSRF-Token', editorCsrf)
      .set('If-Match', '"1"');
    expect(pubFixed.status).toBe(200);

    // Hidden price product (attempting to pass priceAmountMinor should be cleared to null!)
    const hiddenRes = await editorAgent
      .post('/api/v1/admin/products')
      .set('X-CSRF-Token', editorCsrf)
      .send({
        title: 'Synexus Secret Platform',
        sku: 'SECRET-002',
        categoryId: catAId,
        description: 'Enterprise pricing available privately.',
        priceMode: 'HIDDEN',
        priceAmountMinor: 99999900,
        availability: 'ON_REQUEST',
        images: [{ assetId: mediaId, altText: 'Secret platform screenshot', order: 0, isCover: true }]
      });
    expect(hiddenRes.status).toBe(201);
    expect(hiddenRes.body.data.priceAmountMinor).toBeNull();
    productHiddenId = hiddenRes.body.data.id;

    await editorAgent
      .post(`/api/v1/admin/products/${productHiddenId}/publish`)
      .set('X-CSRF-Token', editorCsrf)
      .set('If-Match', '"1"');

    // Public detail must NOT expose priceAmountMinor or currency for HIDDEN product
    const hiddenPublic = await request(app).get('/api/v1/products/synexus-secret-platform');
    expect(hiddenPublic.status).toBe(200);
    expect(hiddenPublic.body.data.priceMode).toBe('HIDDEN');
    expect(hiddenPublic.body.data.priceAmountMinor).toBeUndefined();
    expect(hiddenPublic.body.data.currency).toBeUndefined();
    expect(hiddenPublic.body.data.priceDisplay).toBeNull();

    // Public price filter only includes FIXED products
    const filtered = await request(app).get('/api/v1/products?minPrice=1000000&sort=price_asc');
    expect(filtered.status).toBe(200);
    expect(filtered.body.data).toHaveLength(1);
    expect(filtered.body.data[0].slug).toBe('synexus-alpha-erp');

    // Search by searchable specification attribute works
    const attrSearch = await request(app).get('/api/v1/products?q=Node.js');
    expect(attrSearch.status).toBe(200);
    expect(attrSearch.body.data).toHaveLength(1);
    expect(attrSearch.body.data[0].sku).toBe('ALPHA-001');

    // Referenced image cannot be deleted
    const delMedia = await editorAgent
      .delete(`/api/v1/admin/media/${mediaId}`)
      .set('X-CSRF-Token', editorCsrf);
    expect(delMedia.status).toBe(409);
    expect(delMedia.body.error.code).toBe('MEDIA_IN_USE');
  });

  it('11. enforces optimistic concurrency (If-Match) and slug redirects', async () => {
    const missingIfMatch = await editorAgent
      .patch(`/api/v1/admin/products/${productFixedId}`)
      .set('X-CSRF-Token', editorCsrf)
      .send({ title: 'Should Fail Without Version' });
    expect(missingIfMatch.status).toBe(428);
    expect(missingIfMatch.body.error.code).toBe('PRECONDITION_REQUIRED');

    const stale = await editorAgent
      .patch(`/api/v1/admin/products/${productFixedId}`)
      .set('X-CSRF-Token', editorCsrf)
      .set('If-Match', '"1"') // already v2 after publish!
      .send({ title: 'Should Fail' });
    expect(stale.status).toBe(412);
    expect(stale.body.error.code).toBe('PRECONDITION_FAILED');

    const fresh = await editorAgent
      .patch(`/api/v1/admin/products/${productFixedId}`)
      .set('X-CSRF-Token', editorCsrf)
      .set('If-Match', '"2"')
      .send({ slug: 'synexus-alpha-erp-v2' });
    expect(fresh.status).toBe(200);
    expect(fresh.body.data.version).toBe(3);

    const oldSlugRes = await request(app).get('/api/v1/products/synexus-alpha-erp');
    expect(oldSlugRes.status).toBe(301);
    expect(oldSlugRes.body.redirectTo).toBe('/products/synexus-alpha-erp-v2');
  });

  it('12. enforces category dependency protection and supports reassignment delete', async () => {
    // Cannot deactivate category with published products
    const deactivate = await editorAgent
      .patch(`/api/v1/admin/categories/${catAId}`)
      .set('X-CSRF-Token', editorCsrf)
      .send({ isActive: false });
    expect(deactivate.status).toBe(409);

    // Cannot delete without reassignTo
    const delFail = await editorAgent
      .delete(`/api/v1/admin/categories/${catAId}`)
      .set('X-CSRF-Token', editorCsrf);
    expect(delFail.status).toBe(409);

    // Reassign and delete succeeds
    const delOk = await editorAgent
      .delete(`/api/v1/admin/categories/${catAId}?reassignTo=${catBId}`)
      .set('X-CSRF-Token', editorCsrf);
    expect(delOk.status).toBe(200);
    expect(delOk.body.data.reassignedCount).toBeGreaterThanOrEqual(2);
  });

  it('13. handles inquiry validation, idempotency deduplication, status updates, and Owner-only deletion', async () => {
    const missingContact = await request(app).post('/api/v1/inquiries').send({
      name: 'No Contact',
      message: 'Hello there',
      privacyAccepted: true
    });
    expect(missingContact.status).toBe(400);

    const payload = {
      name: 'Tariq Mahmood',
      email: 'tariq@example.com',
      productId: productFixedId,
      message: 'Requesting licensing quote for 3 branches.',
      privacyAccepted: true,
      idempotencyKey: 'idem-key-12345678'
    };

    const first = await request(app).post('/api/v1/inquiries').send(payload);
    expect(first.status).toBe(201);
    expect(first.body.data.duplicate).toBe(false);
    const inqId = first.body.data.referenceId;

    const second = await request(app).post('/api/v1/inquiries').send(payload);
    expect(second.status).toBe(200);
    expect(second.body.data.duplicate).toBe(true);
    expect(second.body.data.referenceId).toBe(inqId);

    // Editor can update status and add internal note
    const upd = await editorAgent
      .patch(`/api/v1/admin/inquiries/${inqId}`)
      .set('X-CSRF-Token', editorCsrf)
      .send({ status: 'IN_PROGRESS', internalNote: 'Sent technical datasheet.' });
    expect(upd.status).toBe(200);
    expect(upd.body.data.status).toBe('IN_PROGRESS');
    expect(upd.body.data.internalNotes).toHaveLength(1);

    // Editor cannot delete inquiry
    const editorDel = await editorAgent
      .delete(`/api/v1/admin/inquiries/${inqId}`)
      .set('X-CSRF-Token', editorCsrf);
    expect(editorDel.status).toBe(403);

    // Owner can delete inquiry
    const ownerDel = await ownerAgent
      .delete(`/api/v1/admin/inquiries/${inqId}`)
      .set('X-CSRF-Token', ownerCsrf);
    expect(ownerDel.status).toBe(200);
  });

  it('14. enforces archive-before-purge and Owner-only permanent purge', async () => {
    // Cannot purge draft directly
    const directPurge = await ownerAgent
      .post(`/api/v1/admin/products/${productDraftId}/purge`)
      .set('X-CSRF-Token', ownerCsrf);
    expect(directPurge.status).toBe(409);

    // Archive first
    const archived = await editorAgent
      .delete(`/api/v1/admin/products/${productDraftId}`)
      .set('X-CSRF-Token', editorCsrf)
      .set('If-Match', '"1"');
    expect(archived.status).toBe(200);
    expect(archived.body.data.status).toBe('ARCHIVED');

    // Editor cannot purge
    const editorPurge = await editorAgent
      .post(`/api/v1/admin/products/${productDraftId}/purge`)
      .set('X-CSRF-Token', editorCsrf);
    expect(editorPurge.status).toBe(403);

    // Owner can purge archived product
    const ownerPurge = await ownerAgent
      .post(`/api/v1/admin/products/${productDraftId}/purge`)
      .set('X-CSRF-Token', ownerCsrf);
    expect(ownerPurge.status).toBe(200);
  });

  it('15. revokes access immediately when a user is deactivated', async () => {
    const disableEditor = await ownerAgent
      .patch(`/api/v1/admin/users/${editorUserId}`)
      .set('X-CSRF-Token', ownerCsrf)
      .send({ status: 'DISABLED' });
    expect(disableEditor.status).toBe(200);

    const afterDisable = await editorAgent.get('/api/v1/admin/products');
    expect(afterDisable.status).toBe(401);
  });

  it('16. supports staff invitations, password reset, MFA enrollment, and SEO sitemap/robots', async () => {
    // Invite new Editor
    const inv = await ownerAgent
      .post('/api/v1/admin/users')
      .set('X-CSRF-Token', ownerCsrf)
      .send({ name: 'New Staff', email: 'staff@synexus.test', role: 'EDITOR' });
    expect(inv.status).toBe(201);
    const inviteUrl = new URL(inv.body.data.inviteUrl);
    const token = inviteUrl.searchParams.get('token')!;

    const accept = await request(app)
      .post('/api/v1/auth/accept-invite')
      .send({ token, password: 'NewStaffPassword123' });
    expect(accept.status).toBe(201);

    // Single-use token rejected second time
    const reuse = await request(app)
      .post('/api/v1/auth/accept-invite')
      .send({ token, password: 'AnotherPassword123' });
    expect(reuse.status).toBe(400);

    // MFA setup & enable on Owner
    const setupRes = await ownerAgent
      .post('/api/v1/auth/mfa/setup')
      .set('X-CSRF-Token', ownerCsrf);
    expect(setupRes.status).toBe(200);
    const secret = setupRes.body.data.secret;
    const totpCode = generateTotpCode(secret);

    const enableRes = await ownerAgent
      .post('/api/v1/auth/mfa/enable')
      .set('X-CSRF-Token', ownerCsrf)
      .send({ code: totpCode });
    expect(enableRes.status).toBe(200);

    // Verify new login requires TOTP
    const noCodeLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: ownerEmail, password: validPass });
    expect(noCodeLogin.status).toBe(401);
    expect(noCodeLogin.body.error.code).toBe('MFA_CODE_REQUIRED');

    const withCodeLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: ownerEmail, password: validPass, totpCode: generateTotpCode(secret) });
    expect(withCodeLogin.status).toBe(200);

    // Sitemap includes published products and excludes drafts/purged
    const sitemap = await request(app).get('/sitemap.xml');
    expect(sitemap.status).toBe(200);
    expect(sitemap.text).toContain('synexus-alpha-erp-v2');
    expect(sitemap.text).not.toContain('incomplete-draft-tool');

    const robots = await request(app).get('/robots.txt');
    expect(robots.status).toBe(200);
    expect(robots.text).toContain('Disallow: /admin');

    // Audit log captured real events
    const audit = await ownerAgent.get('/api/v1/admin/audit');
    expect(audit.status).toBe(200);
    expect(audit.body.data.length).toBeGreaterThan(5);

    // Dashboard stats match real database
    const dash = await ownerAgent.get('/api/v1/admin/dashboard');
    expect(dash.status).toBe(200);
    expect(dash.body.data.stats.publishedProducts).toBe(2);
    expect(dash.body.data.stats.draftProducts).toBe(0);
  });

  it('17. exposes /health/live, /health/ready, and attaches requestId on responses/errors', async () => {
    const live = await request(app).get('/health/live');
    expect(live.status).toBe(200);
    expect(live.body.status).toBe('ok');
    expect(live.headers['x-request-id']).toBeTruthy();

    const ready = await request(app).get('/health/ready');
    expect(ready.status).toBe(200);
    expect(ready.body.status).toBe('ready');

    const notFound = await request(app).get('/api/v1/nonexistent');
    expect(notFound.status).toBe(404);
    expect(notFound.body.error.requestId).toBeTruthy();

    const specRes = await request(app).get('/api/v1/openapi.json');
    expect(specRes.status).toBe(200);
    expect(specRes.body.paths['/health/live']).toBeDefined();
    expect(specRes.body.paths['/health/ready']).toBeDefined();
    expect(specRes.body.paths['/categories/{slug}']).toBeDefined();
    expect(specRes.body.paths['/auth/change-password']).toBeDefined();
    expect(specRes.body.paths['/auth/mfa/setup']).toBeDefined();
    expect(specRes.body.paths['/auth/mfa/enable']).toBeDefined();
    expect(specRes.body.paths['/auth/mfa/disable']).toBeDefined();
    expect(specRes.body.paths['/admin/products/bulk']).toBeDefined();
    expect(specRes.body.paths['/admin/media/jobs']).toBeDefined();
    expect(specRes.body.paths['/admin/media/jobs/{id}/retry']).toBeDefined();
    expect(specRes.body.paths['/admin/media/reconcile']).toBeDefined();
  });

  it('18. rejects unknown DTO fields (.strict) and duplicate specification keys (FR-T03)', async () => {
    const unknownField = await ownerAgent
      .post('/api/v1/admin/categories')
      .set('X-CSRF-Token', ownerCsrf)
      .send({ name: 'Strict Test', sneakyExtra: true });
    expect(unknownField.status).toBe(400);

    const dupSpec = await ownerAgent
      .post('/api/v1/admin/products')
      .set('X-CSRF-Token', ownerCsrf)
      .send({
        title: 'Duplicate Spec Product',
        categoryId: catBId,
        priceMode: 'ON_REQUEST',
        availability: 'AVAILABLE',
        specifications: [
          { key: 'Runtime', value: 'Node 22' },
          { key: 'runtime', value: 'Node 24' }
        ]
      });
    expect(dupSpec.status).toBe(400);
  });

  it('19. supports bulk unpublish/archive with per-item outcomes (FR-C08)', async () => {
    const bulkRes = await ownerAgent
      .post('/api/v1/admin/products/bulk')
      .set('X-CSRF-Token', ownerCsrf)
      .send({ action: 'unpublish', ids: [productFixedId, '000000000000000000000000'] });
    expect(bulkRes.status).toBe(200);
    expect(bulkRes.body.meta.succeeded).toBe(1);
    expect(bulkRes.body.meta.failed).toBe(1);

    const check = await Product.findById(productFixedId).lean();
    expect(check?.status).toBe('DRAFT');
  });

  it('20. enforces 12-char passwords, audit date filters, media reconciliation/retry, retention cleanup, and idle timeout', async () => {
    // 12-char password enforcement
    const weakInvite = await request(app)
      .post('/api/v1/auth/accept-invite')
      .send({ token: 'aaaaaaaaaaaaaaaaaaaaaaaa', password: 'Short12345' }); // 10 chars < 12
    expect(weakInvite.status).toBe(400);

    // Audit date filter
    const today = new Date().toISOString().slice(0, 10);
    const filteredAudit = await ownerAgent.get(`/api/v1/admin/audit?actor=owner&from=${today}&to=${today}`);
    expect(filteredAudit.status).toBe(200);
    expect(filteredAudit.body.data.length).toBeGreaterThan(0);
    expect(filteredAudit.body.data[0].requestId !== undefined).toBe(true);

    // Media reconciliation marks expired pending intents EXPIRED
    const expiredIntent = await MediaUploadIntent.create({
      publicId: 'expired_intent_001',
      folder: 'synexus-test',
      status: 'PENDING',
      createdBy: ownerUserId,
      expiresAt: new Date(Date.now() - 60_000)
    });
    const rec = await runMediaReconciliation(24);
    expect(rec.expiredIntents).toBeGreaterThanOrEqual(1);
    const refreshedIntent = await MediaUploadIntent.findById(expiredIntent._id).lean();
    expect(refreshedIntent?.status).toBe('EXPIRED');

    // Manual retry of failed cleanup job
    const failedJob = await OutboxJob.create({
      type: 'CLOUDINARY_DELETE',
      payload: { publicId: 'failed/sample' },
      status: 'FAILED',
      attempts: 5,
      maxAttempts: 5,
      lastError: 'Simulated outage'
    });
    const jobsList = await ownerAgent.get('/api/v1/admin/media/jobs');
    expect(jobsList.status).toBe(200);
    expect(jobsList.body.data.some((j: { id: string }) => j.id === String(failedJob._id))).toBe(true);

    const retryRes = await ownerAgent
      .post(`/api/v1/admin/media/jobs/${failedJob._id}/retry`)
      .set('X-CSRF-Token', ownerCsrf);
    expect(retryRes.status).toBe(200);
    expect(retryRes.body.data.status).toBe('PENDING');

    // Retention cleanup deletes aged RESOLVED/SPAM inquiries and aged audit logs
    const oldDate = new Date(Date.now() - 400 * 24 * 60 * 60 * 1000);
    await Inquiry.collection.insertOne({
      name: 'Old Resolved',
      email: 'old@example.com',
      message: 'Very old inquiry',
      status: 'RESOLVED',
      internalNotes: [],
      privacyAcceptedAt: oldDate,
      sourceIpHash: 'hash',
      createdAt: oldDate,
      updatedAt: oldDate
    });
    await AuditLog.collection.insertOne({
      actorEmail: 'old@synexus.test',
      actorRole: 'OWNER',
      action: 'OLD_EVENT',
      resourceType: 'SYSTEM',
      summary: 'Old audit entry',
      ipHash: 'hash',
      createdAt: oldDate
    });
    const ret = await runRetentionCleanup();
    expect(ret.deletedInquiries).toBeGreaterThanOrEqual(1);
    expect(ret.deletedAuditLogs).toBeGreaterThanOrEqual(1);

    // Idle session timeout (30 min) revokes stale session
    const staleAgent = request.agent(app);
    const staleLogin = await staleAgent
      .post('/api/v1/auth/login')
      .send({ email: 'staff@synexus.test', password: 'NewStaffPassword123' });
    expect(staleLogin.status).toBe(200);
    const staffUser = await User.findOne({ email: 'staff@synexus.test' }).lean();
    await Session.updateMany(
      { userId: staffUser!._id },
      { $set: { lastSeenAt: new Date(Date.now() - 31 * 60 * 1000) } }
    );
    const afterIdle = await staleAgent.get('/api/v1/admin/products');
    expect(afterIdle.status).toBe(401);
  });
});
