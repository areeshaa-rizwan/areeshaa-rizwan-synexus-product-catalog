# Synexus Softwares — Product Catalog Web Platform (SRS-CAT-001)

A production-ready, inquiry-based digital product catalog built with the MERN stack and TypeScript. Designed for **Synexus Softwares**, the platform provides a refined public storefront for product discovery and inquiries alongside a secure, role-gated administrative workspace.

> **Important Scope Note:** This platform is an inquiry-based catalog, **not** an e-commerce store. Shopping carts, checkout, online payments, shipping, order processing, customer accounts, and inventory deduction are intentionally excluded. Pricing and availability are informational only.

---

## Architecture

Modular monolithic TypeScript workspace:

```text
product-catalog/
├── server/                 # Express REST API (/api/v1), Mongoose models, Cloudinary, Auth, SEO, OpenAPI
│   ├── src/
│   │   ├── config/         # Zod-validated env, MongoDB connection, Cloudinary helpers, PII-redacted logger
│   │   ├── models/         # 12 Mongoose models with indexes & UTC timestamps
│   │   ├── middleware/     # Auth session, RBAC, CSRF, rate limiting, Zod validation, NoSQL sanitizer, error handler
│   │   ├── schemas/        # Zod request/query validation schemas
│   │   ├── services/       # Domain services (auth, TOTP MFA, products, categories, media, inquiries, outbox, export)
│   │   ├── controllers/    # Express route controllers
│   │   ├── routes/         # Public, Auth, and Admin REST route definitions
│   │   ├── docs/           # OpenAPI 3.1 specification (served at /api/v1/docs & /api/v1/openapi.json)
│   │   ├── scripts/        # initOwner, seed, syncIndexes CLIs
│   │   └── utils/          # Crypto, money (minor units), slugs, projections, URL safety, HTML escaping
│   └── tests/              # Supertest + real MongoDB (mongodb-memory-server) integration & security tests
├── client/                 # React 19 + TypeScript + Vite + Tailwind CSS v4 + React Router
│   ├── public/images/catalog/  # Editorial seed product photography
│   └── src/
│       ├── components/     # Reusable UI primitives, public storefront components, admin forms & MediaPicker
│       ├── context/        # Centralized SiteContext, AuthContext, ToastContext
│       ├── lib/            # Typed API client (CSRF + If-Match), money helpers, WhatsApp builder, SEO hook
│       └── pages/          # Public pages & Admin workspace pages
└── docs/
    ├── OPERATIONS.md       # Deployment, backup/restore, monitoring, security & operational runbook
    └── TEST_REPORT.md      # Automated test execution report
```

---

## Prerequisites

- **Node.js** `>= 20.0.0` (tested on Node `v24.19.0`)
- **npm** `>= 10.0.0`
- **MongoDB** `>= 6.0` (replica set recommended in production for multi-document transactions; standalone local MongoDB works cleanly with automatic fallback)
- **Cloudinary account** (required for live image uploads; never expose the API secret to the frontend)
- **SMTP provider** (optional — asynchronous inquiry/invite/reset notifications via Outbox worker)

---

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy the example environment files and populate your real credentials:

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Generate cryptographically strong secrets for `server/.env`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Use separate generated 64-hex-character values for `SESSION_SECRET` and `MFA_ENCRYPTION_KEY`.

### 3. Synchronize Database Indexes

```bash
npm run sync-indexes
```

### 4. Bootstrap the First Owner Account (One-Time Setup)

Public registration is disabled. Create the initial Owner securely using the CLI:

```bash
npm run init-owner -- --name="Owner Name" --email="owner@yourdomain.com" --password="StrongPassword123"
```

*(You can also run `npm run init-owner` interactively without flags so passwords are not stored in shell history.)*

> **Security Requirement:** In production, set `REQUIRE_OWNER_MFA=true` and enroll TOTP MFA under **Admin → Account Security** immediately after signing in.

### 5. Optional: Seed Realistic Sample Data

Populate sample categories, products (covering Fixed, On Request, and Hidden pricing modes), editorial imagery, and default site settings:

```bash
npm run seed
```

### 6. Start Development Servers

```bash
npm run dev
```

- **Public Catalog:** `http://localhost:5173`
- **Admin Portal:** `http://localhost:5173/admin/login`
- **REST API:** `http://localhost:5000/api/v1`
- **Swagger / OpenAPI Docs:** `http://localhost:5000/api/v1/docs`
- **OpenAPI JSON:** `http://localhost:5000/api/v1/openapi.json`
- **Sitemap:** `http://localhost:5000/sitemap.xml`
- **Robots:** `http://localhost:5000/robots.txt`

---

## Key Features Implemented

### Public Website (`/`)
- **Home (`/`)**: Brand identity, configurable hero headline & banner, featured products (automatically falls back to recently published products), product categories, company intro, contact CTA, and footer.
- **Products (`/products`)**: Responsive grid, search across title/SKU/brand/searchable specs, category filter, availability filter, published-only price range filter, sorting (newest, name, price for fixed items only), pagination (default 24, max 48), URL query param sync, and clear filters button.
- **Product Details (`/products/:slug`)**: Keyboard-accessible image gallery (`ArrowLeft`/`ArrowRight`/`Home`/`End`), SKU, brand, specs table, strict price-visibility enforcement (hidden/on-request amounts never leave the backend), related products, inquiry modal, and configurable WhatsApp inquiry button.
- **Category (`/categories/:slug`)**, **About (`/about`)**, **Contact (`/contact`)**, and accessible **404** pages.
- **SEO**: Unique titles, meta descriptions, canonical URLs, Open Graph tags, `Product` JSON-LD (respecting price visibility), dynamic `/sitemap.xml`, `/robots.txt`, slug redirects (`301`), and server-side HTML metadata injection with real HTTP `404` status codes when serving the production bundle.

### Admin Workspace (`/admin`)
- **Authentication**: Server-side MongoDB sessions stored as SHA-256 hashes in HTTP-only cookies, CSRF protection (`X-CSRF-Token` double-submit + Origin checks), bcrypt (12 rounds), expiring single-use staff invitations, forgot/reset password, immediate session revocation on deactivation, and RFC 6238 TOTP MFA.
- **Roles**: `EDITOR` (products, categories, media, inquiries) and `OWNER` (+ business settings, staff user management, audit logs, catalog CSV/JSON export, permanent product purge, inquiry deletion).
- **Products CRUD**: Draft/Published/Archived/Purged lifecycle, optimistic concurrency control (`version` + `If-Match` returning `412`), partial unique SKU index, publish-readiness validation (title, active category, description, ready cover image with alt text), key/value specs with searchability toggle, minor-unit integer pricing, gallery reordering, cover image selection, and alt text.
- **Categories CRUD**: Flat categories, dependency counts, protection against deactivating/deleting categories referenced by products, and reassignment-on-delete workflow.
- **Cloudinary Media Management**: Backend-signed upload intents, completion verification (JPEG/PNG/WebP only, max 5 MB, max 8,000 px, rejects SVGs and remote URLs), reference-count deletion guard, and Outbox background cleanup with exponential backoff.
- **Inquiries**: Validation (name, email or phone, message, privacy notice), idempotency-key deduplication, IP rate limiting, honeypot field, optional Cloudflare Turnstile CAPTCHA escalation hook, admin statuses (`NEW`/`IN_PROGRESS`/`RESOLVED`/`SPAM`), private internal notes, and Owner-only deletion.
- **Settings, Users & Audit**: Immediate reflection of business settings on the public site, last-active-Owner protection, immutable audit log viewer, and Owner JSON/CSV catalog export (CSV formula-injection hardened).

---

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start backend API and Vite dev server concurrently |
| `npm run build` | Compile TypeScript server and build production client bundle |
| `npm run typecheck` | Type-check both `server` and `client` workspaces |
| `npm run test` | Run backend integration/security tests and frontend unit tests |
| `npm run init-owner` | One-time CLI to create the initial Owner account |
| `npm run seed` | Seed realistic Synexus Softwares catalog data (idempotent) |
| `npm run sync-indexes` | Synchronize all Mongoose indexes including partial unique SKU & TTL indexes |
| `npm start` | Start compiled production server (`server/dist/index.js`) |

---

## Integrations Requiring External Credentials

| Integration | Env Vars Required | Behavior Without Credentials |
| --- | --- | --- |
| **Cloudinary Live Uploads** | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | `/admin/media/intents` returns HTTP `503 CLOUDINARY_NOT_CONFIGURED`; admin UI clearly warns operators. Existing seeded local images continue displaying. |
| **SMTP Email Notifications** | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `INQUIRY_NOTIFY_EMAIL` | Inquiries persist reliably in MongoDB; outbox email jobs record `SKIPPED` without failing submissions. In non-production, reset/invite URLs are returned in responses for local testing. |
| **Cloudflare Turnstile CAPTCHA** | `CAPTCHA_PROVIDER=turnstile`, `CAPTCHA_SECRET_KEY`, `VITE_CAPTCHA_SITE_KEY` | Escalation check is bypassed gracefully until configured. |

---

## Further Documentation

- See [docs/OPERATIONS.md](docs/OPERATIONS.md) for production deployment, TLS/HTTPS, MongoDB backup/restore, monitoring, and incident runbook.
- See [docs/TEST_REPORT.md](docs/TEST_REPORT.md) for automated test results and coverage summary.
