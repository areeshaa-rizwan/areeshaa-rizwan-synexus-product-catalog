import { Link } from 'react-router-dom';
import { ArrowRight, Layers, ShieldCheck, MessageSquare, Package } from 'lucide-react';
import { PublicLayout } from '../../components/public/PublicLayout';
import { ProductCard } from '../../components/public/ProductCard';
import { WhatsAppButton } from '../../components/public/WhatsAppButton';
import { Skeleton } from '../../components/ui';
import { useSite } from '../../context/SiteContext';
import { getResponsiveImageUrl, getResponsiveSrcSet } from '../../lib/image';
import { useSeo } from '../../lib/seo';

export function HomePage() {
  const { site, categories, loading } = useSite();

  useSeo({
    title: site?.seo.defaultTitle || 'Synexus Softwares — Product Catalog',
    description: site?.seo.defaultDescription,
    canonicalPath: '/'
  });

  const featured = site?.featuredProducts ?? [];
  const heroImage = site?.homepageBanner?.url || featured[0]?.coverImage?.url || null;

  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="border-b border-line-subtle bg-sidebar/60">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-22">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="inline-flex items-center gap-2 rounded border border-accent/28 bg-accent/10 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.08em] text-mint">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                {site?.businessName || 'Synexus Softwares'} — Product Catalog
              </p>
              <h1 className="mt-6 text-4xl font-semibold tracking-tight text-ink sm:text-5xl lg:leading-[1.12]">
                {site?.homepageHeadline ||
                  'Structured software products for teams that value reliability.'}
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg">
                {site?.homepageSubheadline ||
                  'Browse our catalog of enterprise applications, cloud utilities, and technical platforms. Reach out directly for specifications, licensing, or deployment guidance.'}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to="/products"
                  className="inline-flex items-center gap-2 rounded-md bg-accent px-5 py-2.5 text-sm font-semibold text-[#0b0f0e] transition-colors hover:bg-accent-hover"
                >
                  Explore Products
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/contact"
                  className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-line-strong hover:bg-elevated"
                >
                  Contact Our Team
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-lg border border-line bg-surface">
                {heroImage ? (
                  <img
                    src={getResponsiveImageUrl(heroImage, 1200)}
                    srcSet={getResponsiveSrcSet(heroImage)}
                    sizes="(max-width: 1024px) 100vw, 42vw"
                    decoding="async"
                    alt={site?.homepageBanner?.altText || site?.businessName || 'Product showcase'}
                    className="aspect-[4/3] w-full object-cover"
                  />
                ) : (
                  <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 p-8 text-center text-ink-muted">
                    <Layers className="h-10 w-10 text-accent" strokeWidth={1.5} />
                    <p className="text-sm font-medium text-ink-secondary">Digital Catalog Platform</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Products */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="flex flex-col justify-between gap-4 border-b border-line-subtle pb-5 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-accent">
              Selected Catalog
            </p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              Featured Products
            </h2>
          </div>
          <Link
            to="/products"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary transition-colors hover:text-accent"
          >
            View all products
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-8">
          {loading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="overflow-hidden rounded-lg border border-line bg-surface">
                  <Skeleton className="aspect-[4/3] w-full rounded-none" />
                  <div className="space-y-3 p-4">
                    <Skeleton className="h-3 w-24" />
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : featured.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-line bg-surface px-6 py-14 text-center">
              <Package className="mb-3 h-8 w-8 text-ink-muted" strokeWidth={1.5} />
              <h3 className="text-sm font-semibold text-ink">Catalog entries coming soon</h3>
              <p className="mt-1 max-w-md text-xs text-ink-secondary">
                No products have been published yet. Reach out directly if you need details about our current solutions.
              </p>
              <Link
                to="/contact"
                className="mt-5 inline-flex items-center rounded-md bg-accent px-4 py-2 text-xs font-semibold text-[#0b0f0e] hover:bg-accent-hover"
              >
                Send an Inquiry
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Product Categories */}
      {categories.length > 0 && (
        <section className="border-y border-line-subtle bg-sidebar/50">
          <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <div className="flex flex-col justify-between gap-4 border-b border-line-subtle pb-5 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-accent">
                  Browse by Discipline
                </p>
                <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                  Product Categories
                </h2>
              </div>
              <Link
                to="/products"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary transition-colors hover:text-accent"
              >
                Browse full catalog
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map((cat) => (
                <Link
                  key={cat.id}
                  to={`/categories/${cat.slug}`}
                  className="group flex flex-col justify-between rounded-lg border border-line bg-surface p-5 transition-colors duration-150 hover:border-accent/40 hover:bg-elevated/70"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-[15px] font-semibold text-ink group-hover:text-mint">
                        {cat.name}
                      </h3>
                      <span className="shrink-0 rounded border border-line bg-inset px-2 py-0.5 font-mono text-[11px] text-ink-secondary tabular-nums">
                        {cat.productCount ?? 0}
                      </span>
                    </div>
                    {cat.description && (
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                        {cat.description}
                      </p>
                    )}
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-accent">
                    Explore category
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Company Introduction */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-accent">
              About Us
            </p>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              {site?.aboutTitle || `About ${site?.businessName || 'Synexus Softwares'}`}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-ink-secondary">
              {site?.companyDescription}
            </p>
            <Link
              to="/about"
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:text-mint"
            >
              Read more about our company
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-7">
            {[
              {
                icon: Layers,
                title: 'Clear Specifications',
                body: 'Every listing outlines deployment specs, SKU identifiers, and configuration attributes upfront.'
              },
              {
                icon: ShieldCheck,
                title: 'Verified Availability',
                body: 'Product availability and pricing modes are managed directly by our team to stay accurate.'
              },
              {
                icon: MessageSquare,
                title: 'Direct Consultation',
                body: 'No automated checkout loops — discuss licensing, integration, or pricing straight with us.'
              }
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-lg border border-line bg-surface p-5"
              >
                <item.icon className="h-4 w-4 text-accent" strokeWidth={1.8} />
                <h3 className="mt-3.5 text-sm font-semibold text-ink">{item.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 rounded-lg border border-line bg-surface px-6 py-8 sm:px-9 md:flex-row md:items-center">
          <div className="max-w-xl">
            <p className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-accent">
              Direct Inquiry
            </p>
            <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-ink sm:text-2xl">
              Need specifications or custom pricing?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              Share your requirements with our team and we will follow up with documentation, availability, and licensing details.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 rounded-md bg-accent px-5 py-2.5 text-sm font-semibold text-[#0b0f0e] transition-colors hover:bg-accent-hover"
            >
              Send an Inquiry
              <ArrowRight className="h-4 w-4" />
            </Link>
            <WhatsAppButton label="WhatsApp Us" variant="solid" />
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
