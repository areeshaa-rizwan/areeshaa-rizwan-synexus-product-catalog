import { Category, Product } from '../models/index.js';
import { getAssetMap } from './media.service.js';
import { toAdminProductDTO } from '../utils/projections.js';

function csvCell(val: unknown): string {
  const str = String(val ?? '');
  // Neutralize formula injection in CSV exports
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function exportCatalog(format: 'json' | 'csv') {
  const [categories, products] = await Promise.all([
    Category.find({}).sort({ displayOrder: 1, name: 1 }).lean(),
    Product.find({ status: { $ne: 'PURGED' } })
      .populate('categoryId', 'name slug isActive')
      .sort({ status: 1, title: 1 })
      .lean()
  ]);

  const assetIds = products.flatMap((p) => (p.images ?? []).map((i) => i.assetId));
  const assetMap = await getAssetMap(assetIds);
  const mappedProducts = products.map((p) => toAdminProductDTO(p, assetMap));

  if (format === 'json') {
    return {
      contentType: 'application/json; charset=utf-8',
      filename: `synexus-catalog-export-${new Date().toISOString().slice(0, 10)}.json`,
      body: JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          categories: categories.map((c) => ({
            id: String(c._id),
            name: c.name,
            slug: c.slug,
            description: c.description,
            displayOrder: c.displayOrder,
            isActive: c.isActive
          })),
          products: mappedProducts
        },
        null,
        2
      )
    };
  }

  const headers = [
    'id',
    'title',
    'slug',
    'sku',
    'category',
    'brand',
    'status',
    'priceMode',
    'priceAmountMinor',
    'currency',
    'availability',
    'isFeatured',
    'version',
    'updatedAt'
  ];

  const rows = mappedProducts.map((p) =>
    [
      p.id,
      p.title,
      p.slug,
      p.sku,
      p.category?.name ?? '',
      p.brand,
      p.status,
      p.priceMode,
      p.priceAmountMinor ?? '',
      p.currency,
      p.availability,
      p.isFeatured,
      p.version,
      p.updatedAt ?? ''
    ]
      .map(csvCell)
      .join(',')
  );

  return {
    contentType: 'text/csv; charset=utf-8',
    filename: `synexus-catalog-export-${new Date().toISOString().slice(0, 10)}.csv`,
    body: [headers.join(','), ...rows].join('\n')
  };
}
