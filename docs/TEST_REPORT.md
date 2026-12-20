# Test Report — Synexus Softwares Product Catalog (SRS-CAT-001)

**Date:** 2026-12-20  
**Environment:** Windows, Node.js `v24.19.0`, Vitest `3.2.7`, MongoDB (`mongodb-memory-server`)  
**Status:** ✅ All automated suites passing (`26/26` tests across backend & frontend)

---

## 1. Summary

| Suite | Command | Files | Passed | Failed | Duration |
| --- | --- | --- | --- | --- | --- |
| Backend Integration & Security API | `npm run test:server` | 1 (`tests/api.test.ts`) | **20** | 0 | 6.04 s |
| Frontend Unit & Component Tests | `npm run test:client` | 4 (`image.test.ts`, `whatsapp.test.ts`, `ProductGallery.test.tsx`, `InquiryForm.test.tsx`) | **6** | 0 | 0.45 s |
| TypeScript Build (Server + Client) | `npm run build` | Both workspaces | **Pass** | 0 | — |

---

## 2. Backend Integration & Security Suite (`server/tests/api.test.ts`)

1. ✅ **Unauthenticated access blocked** — `GET /api/v1/admin/dashboard` and `/admin/products` return `401`.
2. ✅ **Invalid login rejected** — Wrong password returns `401 UNAUTHORIZED`.
3. ✅ **Session auth & cookies** — Owner and Editor login issue `HttpOnly` `synexus_sid` cookie + CSRF token.
4. ✅ **CSRF protection enforced** — State-changing admin request without `X-CSRF-Token` returns `403 CSRF_INVALID`.
5. ✅ **Role-based authorization (RBAC)** — Editor blocked (`403`) from `/admin/settings` (GET/PATCH), `/admin/users`, `/admin/audit`, and `/admin/export/catalog`.
6. ✅ **Last active Owner protection** — Attempting to demote or disable the only active Owner returns `409 LAST_OWNER_PROTECTED`.
7. ✅ **Category CRUD & duplicate slugs** — Creates categories and rejects duplicate slugs (`409`).
8. ✅ **Media upload security & verification** — Rejects SVG files and remote image URLs (`400`); verifies completed upload metadata (`webp`, dimensions, bytes) via service test with mocked remote Cloudinary fetcher; rejects spoofed SVG on completion.
9. ✅ **Publish readiness & draft privacy** — Rejects publishing incomplete products (`422 PUBLISH_REQUIREMENTS_NOT_MET`); drafts never appear in `GET /api/v1/products` or `/products/:slug` (`404`).
10. ✅ **Hidden price protection & media reference guard** — Clears `priceAmountMinor` on write for `HIDDEN` mode; omits `priceAmountMinor`, `currency`, and `priceDisplay` in public responses; price filter & sort only consider `FIXED` products; searchable specification attributes match in `q` search; deleting a referenced image returns `409 MEDIA_IN_USE`.
11. ✅ **Optimistic concurrency & slug redirects** — Stale `If-Match` version returns `412 PRECONDITION_FAILED`; updating slug records redirect so old slug returns `301`.
12. ✅ **Category dependency protection** — Rejects deactivating or deleting a category with published products (`409`); succeeds when `?reassignTo=<id>` is provided and reassigns products.
13. ✅ **Inquiry validation, deduplication & permissions** — Rejects inquiry missing both email and phone (`400`); duplicate `Idempotency-Key` returns `200` with `duplicate: true` and same `referenceId`; Editor can update status and add private internal notes; Editor blocked from deleting inquiry (`403`); Owner can delete (`200`).
14. ✅ **Archive-before-purge & Owner-only purge** — Direct purge on draft returns `409`; Editor purge blocked (`403`); Owner purge on archived product succeeds (`200`).
15. ✅ **Immediate session revocation on deactivation** — Disabling an active Editor immediately causes subsequent requests with that session cookie to return `401`.
16. ✅ **Invites, MFA, SEO, Audit & Dashboard** — Single-use invite token activates staff account and rejects reuse (`400`); TOTP MFA setup/enable requires 6-digit code on next login (`401 MFA_CODE_REQUIRED` → `200` with valid code); `/sitemap.xml` includes published slugs and excludes drafts; `/robots.txt` disallows `/admin`; audit log records events; dashboard counts match real DB state.
17. ✅ **Health endpoints & `requestId` tracking** — `/health/live` (`200 ok`), `/health/ready` (`200 ready` with DB ping), `X-Request-Id` header on responses, and `requestId` included in error envelopes.
18. ✅ **Strict DTOs & duplicate spec keys** — Unknown fields rejected (`.strict()` → `400`); case-insensitive duplicate specification attribute keys rejected (`400`).
19. ✅ **Bulk product actions (`FR-C08`)** — `POST /api/v1/admin/products/bulk` unpublishes/archives up to 100 items and returns accurate per-item outcomes (`succeeded: 1, failed: 1` when mixing valid + missing IDs).
20. ✅ **SRS hardening suite** — Rejects passwords under 12 chars (`NFR-S02`); filters audit logs by `actor`, `from`, and `to` dates (`FR-D04`) with `requestId`; media reconciliation expires stale intents and manual retry resets failed cleanup jobs (`FR-M07`); retention cleanup removes aged `RESOLVED`/`SPAM` inquiries (180d) and audit logs (365d) (`NFR-S06`); 30-min idle session timeout revokes stale sessions (`NFR-S01`).

---

## 3. Frontend Unit & Component Tests

1. ✅ `whatsapp.test.ts` — Returns `null` when WhatsApp number is missing/invalid (no broken buttons).
2. ✅ `whatsapp.test.ts` — Properly strips formatting and URL-encodes product title & URL in `wa.me` link.
3. ✅ `ProductGallery.test.tsx` — Keyboard navigation (`ArrowRight` / `ArrowLeft`) switches active slide and updates `aria-selected` thumbnail state.
4. ✅ `InquiryForm.test.tsx` — Client-side validation blocks submission without name, email/phone, message, and privacy checkbox.

---

## 4. Issues Found & Resolved During Verification

| Issue | Root Cause | Resolution |
| --- | --- | --- |
| Mongoose `FlattenMaps` TS errors in `server` build | `.lean()` return types incompatible with `Partial<IModel>` parameters in `projections.ts` | Replaced with `PlainDoc<T>` projection input typing and explicit string/number normalization |
| Vite `ImportMeta.env` TS error in `client` build | Missing `vite/client` type reference | Added `client/src/vite-env.d.ts` |
| `ProductGallery.test.tsx` multiple `alt` text match | Main gallery image and thumbnail share the same descriptive `alt` text | Updated assertion to check `getAllByAltText` and active thumbnail `aria-selected` state |
| Backend integration tests returning `400` on authenticated & query endpoints | `mongoose.set('sanitizeFilter', true)` wrapped internal `$gt`/`$ne` operators in server-side queries (e.g., `Session.findOne`) causing Mongoose CastErrors | Removed global `sanitizeFilter` from `server/src/config/db.ts` and `tests/helpers/testDb.ts`; NoSQL injection remains blocked at the request boundary by `sanitizeRequest` middleware (`$`, `.`, `__proto__`, `constructor`, `prototype` stripped recursively) |

---

## 5. External Integrations & Unverified Live Items

These items are **implemented** in code with proper configuration hooks, validation, and `.env.example` documentation, but could not be exercised against live external services without real credentials/environment:

- **Live Cloudinary upload/delete round-trip** — Requires `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in `server/.env`. Completion validation & rejection logic was verified via mocked remote fetcher in test #8.
- **Live SMTP email delivery** — Requires `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, and `INQUIRY_NOTIFY_EMAIL`. Outbox gracefully records `SKIPPED` when unconfigured so inquiries are never lost.
- **Live Cloudflare Turnstile CAPTCHA** — Requires `CAPTCHA_PROVIDER=turnstile`, `CAPTCHA_SECRET_KEY`, and `VITE_CAPTCHA_SITE_KEY`.
- **Live MongoDB Atlas / local replica-set transaction run & browser visual/E2E walkthrough** — Requires a running MongoDB instance (`mongod` is not installed locally in this environment; tests ran on `mongodb-memory-server`) and interactive browser execution.
- **Production deployment** — Not deployed (no hosting target/credentials provided).

---

## 6. Dependency Audit Note

`npm install` reported 9 advisories from transitive dependencies (notably dev/tooling packages). Run `npm audit` before production release and evaluate safe non-breaking upgrades (`npm audit fix`). Do not blindly run `--force` without re-running `npm run build && npm test`.
