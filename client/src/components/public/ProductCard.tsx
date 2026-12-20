import { Link } from 'react-router-dom';
import { ArrowRight, Package } from 'lucide-react';
import type { PublicProductDTO } from '../../types/api';
import { getResponsiveImageUrl, getResponsiveSrcSet } from '../../lib/image';
import { Badge } from '../ui';

const availabilityMap: Record<
  PublicProductDTO['availability'],
  { label: string; tone: 'emerald' | 'rose' | 'amber' }
> = {
  AVAILABLE: { label: 'Available', tone: 'emerald' },
  UNAVAILABLE: { label: 'Unavailable', tone: 'rose' },
  ON_REQUEST: { label: 'On Request', tone: 'amber' }
};

export function ProductCard({ product }: { product: PublicProductDTO }) {
  const avail = availabilityMap[product.availability];

  return (
    <Link
      to={`/products/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-lg border border-line bg-surface transition-colors duration-150 hover:border-line-strong hover:bg-elevated/70"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-line-subtle bg-canvas">
        {product.coverImage?.url ? (
          <img
            src={getResponsiveImageUrl(product.coverImage.url, 800)}
            srcSet={getResponsiveSrcSet(product.coverImage.url)}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            alt={product.coverImage.altText || product.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-ink-muted">
            <Package className="h-9 w-9" strokeWidth={1.4} />
          </div>
        )}
        <div className="absolute left-3 top-3">
          <Badge tone={avail.tone} className="bg-sidebar/90 backdrop-blur-xs">
            {avail.label}
          </Badge>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        {product.category && (
          <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-accent">
            {product.category.name}
          </span>
        )}
        <h3 className="mt-1.5 text-[15px] font-semibold leading-snug text-ink transition-colors group-hover:text-mint">
          {product.title}
        </h3>
        {product.sku && (
          <p className="mt-1 font-mono text-[11px] text-ink-muted">SKU: {product.sku}</p>
        )}

        <div className="h-4 flex-1" />
        <div className="flex items-center justify-between gap-2 border-t border-line-subtle pt-3.5">
          <div>
            {product.priceMode === 'FIXED' && product.priceDisplay ? (
              <span className="font-mono text-sm font-semibold text-ink tabular-nums">
                {product.priceDisplay}
              </span>
            ) : product.priceMode === 'ON_REQUEST' ? (
              <span className="text-xs font-medium text-ink-secondary">Price on request</span>
            ) : (
              <span className="text-xs font-medium text-ink-muted">Details on inquiry</span>
            )}
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary transition-colors group-hover:text-accent">
            View
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
