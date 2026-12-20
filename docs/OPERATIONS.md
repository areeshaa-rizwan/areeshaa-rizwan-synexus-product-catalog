# Operations, Deployment & Runbook Guide

## 1. Production Environment Checklist

Before launching **Synexus Softwares Product Catalog** to production:

1. **Secrets**
   - Generate distinct 64-hex-character random values for `SESSION_SECRET` and `MFA_ENCRYPTION_KEY`.
   - Never commit `.env` files to source control. Store secrets in your hosting provider's secret manager.
2. **Cookies & Transport**
   - Serve strictly over HTTPS with TLS termination (Nginx, Cloudflare, Caddy, or managed load balancer).
   - Set `NODE_ENV=production`, `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=lax` (or `strict`), and `TRUST_PROXY=1` (matching your reverse proxy hop count).
   - Set `CLIENT_ORIGIN` and `PUBLIC_SITE_URL` to your exact HTTPS origin(s), e.g. `https://catalog.synexussoftwares.com`.
3. **Database (MongoDB)**
   - Use MongoDB Atlas or a self-hosted **replica set** (`rs0`) so multi-document transactions execute atomically.
   - Use a least-privilege database user with `readWrite` strictly on the `synexus_catalog` database (no `clusterAdmin` or `userAdmin`).
   - Enable network access restrictions / VPC peering / IP allowlist.
   - Run `npm run sync-indexes` after initial deployment (automatic `autoIndex` is disabled in production).
4. **Owner MFA**
   - Set `REQUIRE_OWNER_MFA=true`.
   - Bootstrap the first Owner via `npm run init-owner`, sign in, and immediately enroll TOTP MFA at `/admin/security`.
5. **Cloudinary**
   - Supply `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, and `CLOUDINARY_FOLDER`.
   - Verify no `CLOUDINARY_API_SECRET` value appears in `client/.env` or built frontend assets.
6. **Email (SMTP)**
   - Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, and `INQUIRY_NOTIFY_EMAIL` so inquiries, staff invitations, and password reset emails deliver asynchronously.

---

## 2. Production Build & Single-Server Deployment

The Express backend automatically serves the compiled Vite frontend (`client/dist`) with **server-side HTML metadata injection** and real HTTP `404` responses for missing/unpublished product and category URLs:

```bash
npm ci
npm run build
npm run sync-indexes
npm start
```

Health check endpoint:

```bash
GET /api/v1/health
```

Expected response (`200 OK`):

```json
{ "success": true, "status": "ok", "timestamp": "2026-..." }
```

---

## 3. Backup & Restore Guidance

### Automated MongoDB Backups

Run daily encrypted backups using `mongodump` (or enable MongoDB Atlas Continuous Cloud Backups):

```bash
# Backup (compress to single archive)
mongodump --uri="$MONGODB_URI" --archive=synexus-catalog-$(date +%F).gz --gzip

# Verify archive integrity
mongorestore --dryRun --gzip --archive=synexus-catalog-YYYY-MM-DD.gz

# Restore to a staging or recovery database
mongorestore --uri="$RECOVERY_MONGODB_URI" --gzip --archive=synexus-catalog-YYYY-MM-DD.gz --drop
```

**Retention recommendation:** Keep 7 daily, 4 weekly, and 6 monthly off-site encrypted snapshots.

### Media Assets (Cloudinary)

MongoDB stores only image metadata (`publicId`, `secureUrl`, dimensions, format) — never binaries. Enable Cloudinary backup/versioning rules in your Cloudinary console for disaster recovery.

---

## 4. Logging & Monitoring

- The backend emits structured JSON logs to `stdout`/`stderr` with timestamps, severity levels, and **automatic recursive PII/secret redaction** (`password`, `token`, `secret`, `cookie`, `email`, `phone`, `message`, etc.).
- Route logs to your log aggregator (Datadog, Grafana Loki, CloudWatch, or Papertrail).
- Alert on:
  - `/api/v1/health` non-200 responses
  - Elevated `5xx` error rate
  - `OutboxJob` documents stuck in `FAILED` status (`CLOUDINARY_DELETE`, `INQUIRY_EMAIL`)
  - Repeated `AUTH_LOGIN_FAILED` or `AUTH_MFA_FAILED` audit log spikes

---

## 5. Operational Runbook

### Revoking a Compromised Staff Account
1. Owner signs in to `/admin/users`.
2. Click **Deactivate** on the affected user.
3. Backend sets `status: 'DISABLED'` and revokes all active MongoDB sessions immediately.
4. Review `/admin/audit` for actions taken by that account.

### Recovering the Last Owner Account (Emergency)
1. Connect to MongoDB with a privileged administrative credential via a secure bastion.
2. Temporarily reactivate or reset via a one-off script, rotate `SESSION_SECRET` (invalidating HMAC IP hashes), and immediately re-enroll MFA.
3. Document the incident and verify integrity in `AuditLog`.

### Retrying Failed Outbox Jobs
Inspect failed jobs:

```javascript
db.outboxjobs.find({ status: 'FAILED' })
```

After resolving the root cause (e.g., temporary Cloudinary or SMTP outage), reset jobs to retry automatically:

```javascript
db.outboxjobs.updateMany(
  { status: 'FAILED' },
  { $set: { status: 'PENDING', attempts: 0, nextRunAt: new Date() } }
)
```

### Rotating Secrets
- **`SESSION_SECRET`**: Rotating forces re-login only if cookie signing depends on it; MongoDB session tokens are opaque random SHA-256 hashes, so revoke sessions explicitly via `db.sessions.updateMany({}, { $set: { revokedAt: new Date() } })` during incident response.
- **`MFA_ENCRYPTION_KEY`**: Re-encrypt existing `mfaSecretEncrypted` fields with the new key before removing the old key.
- **`CLOUDINARY_API_SECRET`**: Rotate in Cloudinary Dashboard, update server env, restart API.
