import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, Mail } from 'lucide-react';
import { PublicLayout } from '../../components/public/PublicLayout';
import { ProductGallery } from '../../components/public/ProductGallery';
import { ProductCard } from '../../components/public/ProductCard';
import { InquiryForm } from '../../components/public/InquiryForm';
import { WhatsAppButton } from '../../components/public/WhatsAppButton';
import { Badge, Modal, Skeleton } from '../../components/ui';
import { useSite } from '../../context/SiteContext';
import { ApiError, apiRequest } from '../../lib/api';
import { useSeo } from '../../lib/seo';
import type { PublicProductDTO } from '../../types/api';
import { NotFoundPage } from './NotFoundPage';

const availabilityConfig = {
  AVAILABLE: { label: 'Available', tone: 'emerald' as const },
  UNAVAILABLE: { label: 'Unavailable', tone: 'rose' as const },
  ON_REQUEST: { label: 'On Request', tone: 'amber' as const }
};

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { site } = useSite();

  const [product, setProduct] = useState<PublicProductDTO | null>(null);
  const [related, setRelated] = useState<PublicProductDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [inquiryOpen, setInquiryOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!slug) return;
      setLoading(true);
      setNotFound(false);
      try {
        const res = await apiRequest<{
          success: true;
          redirectTo?: string;
          data: PublicProductDTO;
          related?: PublicProductDTO[];
        }>(`/products/${encodeURIComponent(slug)}`);

        if (cancelled) return;
        if (res.redirectTo) {
          navigate(res.redirectTo, { replace: true });
          return;
        }
        setProduct(res.data);
        setRelated(res.related ?? []);
      } catch (err) {
        if (!cancelled) {
          if (err instanceof ApiError && err.status === 404) {
            setNotFound(true);
          } else {
            setNotFound(true);
          }
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [slug, navigate]);

  const jsonLd = useMemo(() => {
    if (!product) return null;
    const base: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.title,
      description: product.description.slice(0, 300),
      ...(product.sku ? { sku: product.sku } : {}),
      ...(product.brand ? { brand: { '@type': 'Brand', name: product.brand } } : {}),
      ...(product.coverImage?.url ? { image: [product.coverImage.url] } : {})
    };
    if (product.priceMode === 'FIXED' && product.priceAmountMinor !== undefined && product.currency) {
      base.offers = {
        '@type': 'Offer',
        price: (product.priceAmountMinor / 100).toFixed(2),
        priceCurrency: product.currency,
        availability:
          product.availability === 'AVAILABLE'
            ? 'https://schema.org/InStock'
            : product.availability === 'UNAVAILABLE'
              ? 'https://schema.org/OutOfStock'
              : 'https://schema.org/PreOrder'
      };
    }
    return base;
  }, [product]);

  useSeo({
    title: product
      ? site?.seo.titleTemplate.replace('%s', product.title) || `${product.title} | Synexus Softwares`
      : notFound
        ? 'Product Not Found | Synexus Softwares'
        : site?.seo.defaultTitle || 'Synexus Softwares',
    description: product?.description?.slice(0, 160),
    canonicalPath: product ? `/products/${product.slug}` : undefined,
    ogImage: product?.coverImage?.url,
    jsonLd
  });

  if (notFound) {
    return (
      <NotFoundPage
        title="Product not found"
        description="This product may have been removed, archived, or the link may be incorrect."
      />
    );
  }

  const productUrl =
    typeof window !== 'undefined' && product
      ? `${window.location.origin}/products/${product.slug}`
      : '';

  return (
    <PublicLayout>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        {loading || !product ? (
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <Skeleton className="aspect-[4/3] w-full" />
            </div>
            <div className="space-y-4 lg:col-span-6">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-10 w-3/4" />
              <Skeleton className="h-7 w-40" />
              <Skeleton className="h-28 w-full" />
            </div>
          </div>
        ) : (
          <>
            {/* Breadcrumb */}
            <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
              <Link to="/" className="hover:text-accent">
                Home
              </Link>
              <ChevronRight className="h-3.5 w-3.5" />
              <Link to="/products" className="hover:text-accent">
                Products
              </Link>
              {product.category && (
                <>
                  <ChevronRight className="h-3.5 w-3.5" />
                  <Link to={`/categories/${product.category.slug}`} className="hover:text-accent">
                    {product.category.name}
                  </Link>
                </>
              )}
              <ChevronRight className="h-3.5 w-3.5" />
              <span className="truncate font-medium text-ink-secondary">{product.title}</span>
            </nav>

            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
              {/* Gallery */}
              <div className="lg:col-span-6">
                <ProductGallery images={product.images} productTitle={product.title} />
              </div>

              {/* Details */}
              <div className="lg:col-span-6">
                <div className="flex flex-wrap items-center gap-2">
                  {product.category && (
                    <Link
                      to={`/categories/${product.category.slug}`}
                      className="text-[11px] font-semibold uppercase tracking-[0.08em] text-accent hover:text-mint"
                    >
                      {product.category.name}
                    </Link>
                  )}
                  <Badge tone={availabilityConfig[product.availability].tone}>
                    {availabilityConfig[product.availability].label}
                  </Badge>
                </div>

                <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink">
                  {product.title}
                </h1>

                <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-muted">
                  {product.brand && (
                    <span>
                      Brand: <strong className="font-medium text-ink-secondary">{product.brand}</strong>
                    </span>
                  )}
                  {product.sku && (
                    <span className="font-mono">
                      SKU: <strong className="font-medium text-ink-secondary">{product.sku}</strong>
                    </span>
                  )}
                </div>

                {/* Price Panel */}
                <div className="mt-6 rounded-lg border border-line bg-surface px-5 py-4">
                  <p className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-ink-muted">
                    Pricing
                  </p>
                  {product.priceMode === 'FIXED' && product.priceDisplay ? (
                    <p className="mt-1 font-mono text-2xl font-semibold text-ink tabular-nums">
                      {product.priceDisplay}
                    </p>
                  ) : product.priceMode === 'ON_REQUEST' ? (
                    <p className="mt-1 text-lg font-semibold text-ink">Price on request</p>
                  ) : (
                    <p className="mt-1 text-sm font-medium text-ink-secondary">
                      Contact our team for pricing details and configuration options.
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-ink-muted">
                    Informational pricing only. Submit an inquiry for formal quotations and deployment terms.
                  </p>
                </div>

                {/* Inquiry Actions */}
                <div className="mt-6 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setInquiryOpen(true)}
                    className="inline-flex items-center justify-center gap-2 rounded-md bg-accent px-5 py-2.5 text-sm font-semibold text-[#0b0f0e] transition-colors hover:bg-accent-hover cursor-pointer"
                  >
                    <Mail className="h-4 w-4" />
                    Contact Inquiry
                  </button>
                  <WhatsAppButton
                    productTitle={product.title}
                    productUrl={productUrl}
                    label="Inquire via WhatsApp"
                  />
                </div>

                {/* Description */}
                <div className="mt-8 border-t border-line-subtle pt-6">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
                    Overview
                  </h2>
                  <div className="mt-3 space-y-3 whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
                    {product.description}
                  </div>
                </div>

                {/* Specifications */}
                {product.specifications.length > 0 && (
                  <div className="mt-8 border-t border-line-subtle pt-6">
                    <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
                      Specifications
                    </h2>
                    <dl className="mt-3 divide-y divide-line-subtle overflow-hidden rounded-lg border border-line bg-surface">
                      {product.specifications.map((spec, idx) => (
                        <div key={`${spec.key}-${idx}`} className="grid grid-cols-1 gap-1 px-4 py-3 text-xs sm:grid-cols-3">
                          <dt className="font-medium text-ink-secondary">{spec.key}</dt>
                          <dd className="text-ink sm:col-span-2">{spec.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}
              </div>
            </div>

            {/* Related Products */}
            {related.length > 0 && (
              <section className="mt-16 border-t border-line-subtle pt-12">
                <h2 className="text-xl font-semibold tracking-tight text-ink">
                  Related Products
                </h2>
                <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {related.map((item) => (
                    <ProductCard key={item.id} product={item} />
                  ))}
                </div>
              </section>
            )}

            <Modal
              open={inquiryOpen}
              onClose={() => setInquiryOpen(false)}
              title="Product Inquiry"
              description="Send your questions directly to our team. We will respond via your email or phone."
            >
              <InquiryForm productId={product.id} productTitle={product.title} compact />
            </Modal>
          </>
        )}
      </div>
    </PublicLayout>
  );
}
