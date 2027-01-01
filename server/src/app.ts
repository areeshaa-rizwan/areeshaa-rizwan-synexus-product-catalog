import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import fs from 'fs';
import helmet from 'helmet';
import mongoose from 'mongoose';
import path from 'path';
import swaggerUi from 'swagger-ui-express';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import { getRobotsTxt, getSitemapXml } from './controllers/seo.controller.js';
import { openApiSpec } from './docs/openapi.js';
import { loadSession } from './middleware/auth.js';
import { attachCsrfCookie, verifyCsrf } from './middleware/csrf.js';
import { errorHandler, notFoundApiHandler } from './middleware/errorHandler.js';
import { attachRequestId } from './middleware/requestId.js';
import { sanitizeRequest } from './middleware/sanitize.js';
import { Category, Product, SiteSettings, SlugRedirect } from './models/index.js';
import adminRoutes from './routes/admin.routes.js';
import authRoutes from './routes/auth.routes.js';
import publicRoutes from './routes/public.routes.js';
import { escapeHtml } from './utils/escapeHtml.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  if (env.TRUST_PROXY > 0) {
    app.set('trust proxy', env.TRUST_PROXY);
  }

  // Security headers with practical CSP for Google Fonts, Cloudinary, and Turnstile
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", 'https://challenges.cloudflare.com'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com'],
          connectSrc: [
            "'self'",
            'https://api.cloudinary.com',
            'https://challenges.cloudflare.com',
            ...env.clientOrigins
          ],
          frameSrc: ['https://challenges.cloudflare.com'],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          frameAncestors: ["'none'"],
          ...(env.isProduction ? { upgradeInsecureRequests: [] } : {})
        }
      },
      strictTransportSecurity: env.isProduction
        ? { maxAge: 31536000, includeSubDomains: true, preload: true }
        : false,
      crossOriginEmbedderPolicy: false
    })
  );

  // Strict CORS
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        const normalized = origin.replace(/\/+$/, '');
        if (
          env.clientOrigins.includes(normalized) ||
          (!env.isProduction &&
            (normalized.startsWith('http://localhost:') ||
              normalized.startsWith('http://127.0.0.1:')))
        ) {
          callback(null, true);
          return;
        }
        callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
      exposedHeaders: ['ETag']
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '256kb' }));
  app.use(cookieParser());
  app.use(attachRequestId);
  app.use(sanitizeRequest);
  app.use(attachCsrfCookie);
  app.use(loadSession);

  // Liveness & readiness health endpoints (no config leaked)
  const liveHandler = (_req: express.Request, res: express.Response) => {
    res.json({ success: true, status: 'ok', timestamp: new Date().toISOString() });
  };
  const readyHandler = async (_req: express.Request, res: express.Response) => {
    const dbReady = mongoose.connection.readyState === 1;
    if (!dbReady) {
      res.status(503).json({ success: false, status: 'unavailable' });
      return;
    }
    try {
      await mongoose.connection.db?.admin().ping();
      res.json({ success: true, status: 'ready', timestamp: new Date().toISOString() });
    } catch {
      res.status(503).json({ success: false, status: 'unavailable' });
    }
  };

  app.get('/health/live', liveHandler);
  app.get('/health/ready', (req, res) => void readyHandler(req, res));
  app.get('/api/v1/health/live', liveHandler);
  app.get('/api/v1/health/ready', (req, res) => void readyHandler(req, res));
  app.get('/api/v1/health', liveHandler);

  // OpenAPI / Swagger Docs
  app.get('/api/v1/openapi.json', (_req, res) => {
    res.json(openApiSpec);
  });
  app.use('/api/v1/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  // SEO endpoints
  app.get('/robots.txt', getRobotsTxt);
  app.get('/sitemap.xml', getSitemapXml);

  // Versioned REST API with CSRF check on mutations
  app.use('/api/v1', verifyCsrf, publicRoutes);
  app.use('/api/v1/auth', verifyCsrf, authRoutes);
  app.use('/api/v1/admin', verifyCsrf, adminRoutes);

  app.use('/api', notFoundApiHandler);

  // Production static serving + SSR meta injection & proper HTTP 404 for missing/unpublished routes
  const clientDist = path.resolve(__dirname, '../../client/dist');
  const indexHtmlPath = path.join(clientDist, 'index.html');
  if (fs.existsSync(clientDist) && fs.existsSync(indexHtmlPath)) {
    app.use(express.static(clientDist, { index: false, maxAge: '1h' }));

    app.get('*', async (req, res, next) => {
      try {
        const isAdminRoute = req.path === '/admin' || req.path.startsWith('/admin/');
        if (isAdminRoute) {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        }
        const htmlTemplate = await fs.promises.readFile(indexHtmlPath, 'utf8');
        const settings = await SiteSettings.findOne({ key: 'default' }).lean();
        const base = (settings?.seoSiteUrl || env.publicSiteUrl).replace(/\/+$/, '');
        let title = settings?.seoDefaultTitle || 'Synexus Softwares — Product Catalog';
        let description =
          settings?.seoDefaultDescription ||
          'Explore software products and digital platforms from Synexus Softwares.';
        let canonical = `${base}${req.path === '/' ? '' : req.path}`;
        let statusCode = 200;

        const productMatch = req.path.match(/^\/products\/([^/]+)\/?$/);
        if (productMatch) {
          const slug = decodeURIComponent(productMatch[1]).toLowerCase();
          const product = await Product.findOne({ slug, status: 'PUBLISHED' }).lean();
          if (!product) {
            const redirect = await SlugRedirect.findOne({ entityType: 'PRODUCT', oldSlug: slug }).lean();
            if (redirect) {
              const target = await Product.findOne({ _id: redirect.entityId, status: 'PUBLISHED' }).lean();
              if (target) {
                res.redirect(301, `/products/${encodeURIComponent(target.slug)}`);
                return;
              }
            }
            statusCode = 404;
            title = `Product Not Found | ${settings?.businessName || 'Synexus Softwares'}`;
          } else {
            const tpl = settings?.seoTitleTemplate || '%s | Synexus Softwares';
            title = tpl.replace('%s', product.title);
            description = (product.description || description).slice(0, 160);
            canonical = `${base}/products/${encodeURIComponent(product.slug)}`;
          }
        }

        const catMatch = req.path.match(/^\/categories\/([^/]+)\/?$/);
        if (catMatch) {
          const slug = decodeURIComponent(catMatch[1]).toLowerCase();
          const cat = await Category.findOne({ slug, isActive: true }).lean();
          if (!cat) {
            const redirect = await SlugRedirect.findOne({ entityType: 'CATEGORY', oldSlug: slug }).lean();
            if (redirect) {
              const target = await Category.findOne({ _id: redirect.entityId, isActive: true }).lean();
              if (target) {
                res.redirect(301, `/categories/${encodeURIComponent(target.slug)}`);
                return;
              }
            }
            statusCode = 404;
            title = `Category Not Found | ${settings?.businessName || 'Synexus Softwares'}`;
          } else {
            const tpl = settings?.seoTitleTemplate || '%s | Synexus Softwares';
            title = tpl.replace('%s', cat.name);
            description = (cat.description || description).slice(0, 160);
            canonical = `${base}/categories/${encodeURIComponent(cat.slug)}`;
          }
        }

        const injected = htmlTemplate
          .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(title)}</title>`)
          .replace(
            /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/,
            `<meta name="description" content="${escapeHtml(description)}" />`
          )
          .replace(
            /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/,
            `<meta property="og:title" content="${escapeHtml(title)}" />`
          )
          .replace(
            /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/,
            `<meta property="og:description" content="${escapeHtml(description)}" />`
          )
          .replace('</head>', `  <link rel="canonical" href="${escapeHtml(canonical)}" />\n  </head>`);

        if (statusCode === 404) {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        }
        res.status(statusCode).type('html').send(injected);
      } catch (err) {
        next(err);
      }
    });
  }

  app.use(errorHandler);
  return app;
}
