import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { Category, Product, SiteSettings } from '../models/index.js';
import { escapeHtml } from '../utils/escapeHtml.js';

function getSiteBaseUrl(settingsUrl?: string): string {
  const raw = settingsUrl?.trim() || env.publicSiteUrl;
  return raw.replace(/\/+$/, '');
}

export async function getRobotsTxt(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const settings = await SiteSettings.findOne({ key: 'default' }).lean();
    const base = getSiteBaseUrl(settings?.seoSiteUrl);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        `Sitemap: ${base}/sitemap.xml`
      ].join('\n')
    );
  } catch (err) {
    next(err);
  }
}

export async function getSitemapXml(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const [settings, categories, products] = await Promise.all([
      SiteSettings.findOne({ key: 'default' }).lean(),
      Category.find({ isActive: true }).select('slug updatedAt').lean(),
      Product.find({ status: 'PUBLISHED' }).select('slug updatedAt').lean()
    ]);

    const base = getSiteBaseUrl(settings?.seoSiteUrl);
    const urls: Array<{ loc: string; lastmod?: string; priority: string }> = [
      { loc: `${base}/`, priority: '1.0' },
      { loc: `${base}/products`, priority: '0.9' },
      { loc: `${base}/about`, priority: '0.6' },
      { loc: `${base}/contact`, priority: '0.7' }
    ];

    for (const c of categories) {
      urls.push({
        loc: `${base}/categories/${encodeURIComponent(c.slug)}`,
        lastmod: c.updatedAt ? new Date(c.updatedAt).toISOString() : undefined,
        priority: '0.8'
      });
    }

    for (const p of products) {
      urls.push({
        loc: `${base}/products/${encodeURIComponent(p.slug)}`,
        lastmod: p.updatedAt ? new Date(p.updatedAt).toISOString() : undefined,
        priority: '0.8'
      });
    }

    const xmlEntries = urls
      .map(
        (u) =>
          `  <url>\n    <loc>${escapeHtml(u.loc)}</loc>${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}\n    <priority>${u.priority}</priority>\n  </url>`
      )
      .join('\n');

    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xmlEntries}\n</urlset>`
    );
  } catch (err) {
    next(err);
  }
}
