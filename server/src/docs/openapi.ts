export const openApiSpec = {
  openapi: '3.1.0',
  info: {
    title: 'Synexus Softwares Product Catalog API',
    version: '1.0.0',
    description:
      'REST API (SRS-CAT-001) powering the Synexus Softwares inquiry-based product catalog and role-gated administrative workspace.'
  },
  servers: [{ url: '/api/v1', description: 'API v1' }],
  tags: [
    { name: 'System', description: 'Liveness and readiness probes' },
    { name: 'Public', description: 'Public catalog browsing and inquiry submission' },
    { name: 'Auth', description: 'Session authentication, MFA, password reset, and invitations' },
    { name: 'Admin Products', description: 'Product CRUD, lifecycle transitions, and Owner purge' },
    { name: 'Admin Categories', description: 'Category management and dependency-safe deletion' },
    { name: 'Admin Media', description: 'Signed Cloudinary upload intents and media library' },
    { name: 'Admin Inquiries', description: 'Inquiry triage and internal notes' },
    { name: 'Owner', description: 'Settings, staff users, audit logs, and catalog export' }
  ],
  components: {
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'synexus_sid'
      },
      csrfHeader: {
        type: 'apiKey',
        in: 'header',
        name: 'X-CSRF-Token'
      }
    }
  },
  paths: {
    '/health/live': {
      get: { tags: ['System'], summary: 'Liveness probe (also mounted at /health/live)', responses: { '200': { description: 'OK' } } }
    },
    '/health/ready': {
      get: { tags: ['System'], summary: 'Readiness probe verifying MongoDB connectivity (also mounted at /health/ready)', responses: { '200': { description: 'Ready' }, '503': { description: 'Unavailable' } } }
    },
    '/site': {
      get: { tags: ['Public'], summary: 'Get public site settings and featured products', responses: { '200': { description: 'OK' } } }
    },
    '/products': {
      get: {
        tags: ['Public'],
        summary: 'Search, filter, sort, and paginate published products',
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' } },
          { name: 'category', in: 'query', schema: { type: 'string' } },
          { name: 'availability', in: 'query', schema: { type: 'string', enum: ['AVAILABLE', 'UNAVAILABLE', 'ON_REQUEST'] } },
          { name: 'minPrice', in: 'query', schema: { type: 'integer' } },
          { name: 'maxPrice', in: 'query', schema: { type: 'integer' } },
          { name: 'sort', in: 'query', schema: { type: 'string', enum: ['newest', 'name_asc', 'name_desc', 'price_asc', 'price_desc'] } },
          { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', default: 24, maximum: 48 } }
        ],
        responses: { '200': { description: 'OK' } }
      }
    },
    '/products/{slug}': {
      get: {
        tags: ['Public'],
        summary: 'Get a published product by slug (or 301 redirect if slug changed)',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'OK' }, '301': { description: 'Slug redirect' }, '404': { description: 'Not found or unpublished' } }
      }
    },
    '/categories': {
      get: { tags: ['Public'], summary: 'List active categories with published product counts', responses: { '200': { description: 'OK' } } }
    },
    '/categories/{slug}': {
      get: {
        tags: ['Public'],
        summary: 'Get an active category by slug (or 301 redirect if slug changed)',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'OK' }, '301': { description: 'Slug redirect' }, '404': { description: 'Not found or inactive' } }
      }
    },
    '/inquiries': {
      post: {
        tags: ['Public'],
        summary: 'Submit a product or general contact inquiry (supports Idempotency-Key)',
        responses: { '201': { description: 'Created' }, '200': { description: 'Duplicate ignored (idempotent)' }, '400': { description: 'Validation error' } }
      }
    },
    '/auth/login': {
      post: { tags: ['Auth'], summary: 'Sign in using email, password, and optional TOTP code', responses: { '200': { description: 'OK' }, '401': { description: 'Unauthorized' } } }
    },
    '/auth/logout': {
      post: { tags: ['Auth'], summary: 'Revoke current session and clear cookie', responses: { '200': { description: 'OK' } } }
    },
    '/auth/me': {
      get: { tags: ['Auth'], summary: 'Get authenticated user profile and CSRF token', responses: { '200': { description: 'OK' }, '401': { description: 'Unauthenticated' } } }
    },
    '/auth/forgot-password': {
      post: { tags: ['Auth'], summary: 'Request single-use password reset link', responses: { '200': { description: 'OK' } } }
    },
    '/auth/reset-password': {
      post: { tags: ['Auth'], summary: 'Reset password using valid token', responses: { '200': { description: 'OK' }, '400': { description: 'Invalid/expired token' } } }
    },
    '/auth/accept-invite': {
      post: { tags: ['Auth'], summary: 'Accept expiring staff invitation and set password', responses: { '201': { description: 'Accepted' } } }
    },
    '/auth/change-password': {
      post: { tags: ['Auth'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Change password for authenticated user', responses: { '200': { description: 'Updated' }, '400': { description: 'Invalid password' }, '401': { description: 'Unauthorized' } } }
    },
    '/auth/mfa/setup': {
      post: { tags: ['Auth'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Generate TOTP secret and otpauth URI for MFA enrollment', responses: { '200': { description: 'OK' }, '401': { description: 'Unauthorized' } } }
    },
    '/auth/mfa/enable': {
      post: { tags: ['Auth'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Verify TOTP code and enable MFA for current user', responses: { '200': { description: 'Enabled' }, '400': { description: 'Invalid code' } } }
    },
    '/auth/mfa/disable': {
      post: { tags: ['Auth'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Disable MFA after verifying current password and TOTP code', responses: { '200': { description: 'Disabled' }, '400': { description: 'Invalid code' }, '401': { description: 'Unauthorized' } } }
    },
    '/admin/dashboard': {
      get: { tags: ['Admin Products'], security: [{ cookieAuth: [] }], summary: 'Live catalog & inquiry statistics', responses: { '200': { description: 'OK' } } }
    },
    '/admin/products': {
      get: { tags: ['Admin Products'], security: [{ cookieAuth: [] }], summary: 'List products (all statuses except purged)', responses: { '200': { description: 'OK' } } },
      post: { tags: ['Admin Products'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Create a draft product', responses: { '201': { description: 'Created' } } }
    },
    '/admin/products/bulk': {
      post: { tags: ['Admin Products'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Bulk archive or unpublish up to 100 products with per-item outcomes', responses: { '200': { description: 'Processed' }, '400': { description: 'Validation error' } } }
    },
    '/admin/products/{id}': {
      get: { tags: ['Admin Products'], security: [{ cookieAuth: [] }], summary: 'Get product with ETag version', responses: { '200': { description: 'OK' } } },
      patch: {
        tags: ['Admin Products'],
        security: [{ cookieAuth: [] }, { csrfHeader: [] }],
        summary: 'Update product (requires If-Match header for optimistic locking)',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'string' } },
          { name: 'If-Match', in: 'header', required: true, schema: { type: 'string' }, description: 'Quoted current product version, e.g. "2"' }
        ],
        responses: { '200': { description: 'OK' }, '412': { description: 'Version conflict' }, '428': { description: 'If-Match header required' } }
      },
      delete: { tags: ['Admin Products'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Archive product', responses: { '200': { description: 'Archived' } } }
    },
    '/admin/products/{id}/publish': {
      post: { tags: ['Admin Products'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Publish product (validates completeness)', responses: { '200': { description: 'Published' }, '422': { description: 'Incomplete' } } }
    },
    '/admin/products/{id}/unpublish': {
      post: { tags: ['Admin Products'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Move published product to draft', responses: { '200': { description: 'OK' } } }
    },
    '/admin/products/{id}/restore': {
      post: { tags: ['Admin Products'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Restore archived product to draft', responses: { '200': { description: 'OK' } } }
    },
    '/admin/products/{id}/purge': {
      post: { tags: ['Owner'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Permanently delete archived product (Owner only)', responses: { '200': { description: 'Purged' }, '409': { description: 'Not archived' } } }
    },
    '/admin/categories': {
      get: { tags: ['Admin Categories'], security: [{ cookieAuth: [] }], summary: 'List categories with dependency counts', responses: { '200': { description: 'OK' } } },
      post: { tags: ['Admin Categories'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Create category', responses: { '201': { description: 'Created' } } }
    },
    '/admin/categories/{id}': {
      patch: { tags: ['Admin Categories'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Update category (guards active published dependencies)', responses: { '200': { description: 'OK' }, '409': { description: 'Has published products' } } },
      delete: { tags: ['Admin Categories'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Delete category (supports ?reassignTo=<id>)', responses: { '200': { description: 'Deleted' }, '409': { description: 'Referenced by products' } } }
    },
    '/admin/media/intents': {
      post: { tags: ['Admin Media'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Create signed Cloudinary upload intent', responses: { '201': { description: 'Created' } } }
    },
    '/admin/media/intents/{id}/complete': {
      post: { tags: ['Admin Media'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Verify completed Cloudinary upload and save asset metadata', responses: { '201': { description: 'Verified' } } }
    },
    '/admin/media/jobs': {
      get: { tags: ['Admin Media'], security: [{ cookieAuth: [] }], summary: 'List background media cleanup jobs and failure status', responses: { '200': { description: 'OK' } } }
    },
    '/admin/media/jobs/{id}/retry': {
      post: { tags: ['Admin Media'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Re-queue a failed or skipped media cleanup job', responses: { '200': { description: 'Queued' }, '404': { description: 'Not found' } } }
    },
    '/admin/media/reconcile': {
      post: { tags: ['Owner'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Expire stale upload intents and queue orphan asset cleanup (Owner only)', responses: { '200': { description: 'Reconciled' } } }
    },
    '/admin/media': {
      get: { tags: ['Admin Media'], security: [{ cookieAuth: [] }], summary: 'List media library assets with reference counts', responses: { '200': { description: 'OK' } } }
    },
    '/admin/media/{id}': {
      patch: { tags: ['Admin Media'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Update media default alt text', responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Admin Media'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Queue deletion of unreferenced media asset', responses: { '200': { description: 'Queued' }, '409': { description: 'Still referenced' } } }
    },
    '/admin/inquiries': {
      get: { tags: ['Admin Inquiries'], security: [{ cookieAuth: [] }], summary: 'List and filter inquiries', responses: { '200': { description: 'OK' } } }
    },
    '/admin/inquiries/{id}': {
      patch: { tags: ['Admin Inquiries'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Update inquiry status or add internal note', responses: { '200': { description: 'OK' } } },
      delete: { tags: ['Owner'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Delete inquiry (Owner only)', responses: { '200': { description: 'Deleted' } } }
    },
    '/admin/settings': {
      get: { tags: ['Owner'], security: [{ cookieAuth: [] }], summary: 'Get business settings (Owner only)', responses: { '200': { description: 'OK' } } },
      patch: { tags: ['Owner'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Update business settings (Owner only)', responses: { '200': { description: 'OK' } } }
    },
    '/admin/users': {
      get: { tags: ['Owner'], security: [{ cookieAuth: [] }], summary: 'List staff accounts (Owner only)', responses: { '200': { description: 'OK' } } },
      post: { tags: ['Owner'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Invite staff user (Owner only)', responses: { '201': { description: 'Invited' } } }
    },
    '/admin/users/{id}': {
      patch: { tags: ['Owner'], security: [{ cookieAuth: [] }, { csrfHeader: [] }], summary: 'Update staff user role or status (protects last Owner)', responses: { '200': { description: 'OK' } } }
    },
    '/admin/audit': {
      get: { tags: ['Owner'], security: [{ cookieAuth: [] }], summary: 'Query immutable audit log (Owner only)', responses: { '200': { description: 'OK' } } }
    },
    '/admin/export/catalog': {
      get: { tags: ['Owner'], security: [{ cookieAuth: [] }], summary: 'Export catalog as JSON or CSV (Owner only)', responses: { '200': { description: 'File download' } } }
    }
  }
};
