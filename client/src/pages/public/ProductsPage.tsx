import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { PackageSearch, Search, SlidersHorizontal, X } from 'lucide-react';
import { PublicLayout } from '../../components/public/PublicLayout';
import { ProductCard } from '../../components/public/ProductCard';
import { Alert, Button, EmptyState, Pagination, Skeleton } from '../../components/ui';
import { useSite } from '../../context/SiteContext';
import { apiRequest, buildQueryString } from '../../lib/api';
import { majorToMinor } from '../../lib/money';
import { useSeo } from '../../lib/seo';
import type { PaginationMeta, PublicProductDTO } from '../../types/api';

export function ProductsPage() {
  const { site, categories } = useSite();
  const [searchParams, setSearchParams] = useSearchParams();

  const q = searchParams.get('q') ?? '';
  const category = searchParams.get('category') ?? '';
  const availability = searchParams.get('availability') ?? '';
  const minPriceParam = searchParams.get('minPrice') ?? '';
  const maxPriceParam = searchParams.get('maxPrice') ?? '';
  const sort = searchParams.get('sort') ?? 'newest';
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);
  const limit = Math.min(48, Math.max(1, Number.parseInt(searchParams.get('limit') ?? '24', 10) || 24));

  const [searchInput, setSearchInput] = useState(q);
  const [minPriceInput, setMinPriceInput] = useState(minPriceParam);
  const [maxPriceInput, setMaxPriceInput] = useState(maxPriceParam);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [products, setProducts] = useState<PublicProductDTO[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, limit: 24, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useSeo({
    title: site?.seo.titleTemplate.replace('%s', 'Products') || 'Products | Synexus Softwares',
    description: `Browse the complete ${site?.businessName || 'Synexus Softwares'} product catalog. Search, filter by category, availability, or published pricing.`,
    canonicalPath: '/products'
  });

  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  useEffect(() => {
    setMinPriceInput(minPriceParam);
    setMaxPriceInput(maxPriceParam);
  }, [minPriceParam, maxPriceParam]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const minMinor = minPriceParam ? majorToMinor(minPriceParam) : undefined;
        const maxMinor = maxPriceParam ? majorToMinor(maxPriceParam) : undefined;
        const qs = buildQueryString({
          q: q || undefined,
          category: category || undefined,
          availability: availability || undefined,
          minPrice: minMinor !== null && minMinor !== undefined ? minMinor : undefined,
          maxPrice: maxMinor !== null && maxMinor !== undefined ? maxMinor : undefined,
          sort,
          page,
          limit
        });
        const res = await apiRequest<{
          success: true;
          data: PublicProductDTO[];
          pagination: PaginationMeta;
        }>(`/products${qs}`);
        if (!cancelled) {
          setProducts(res.data);
          setPagination(res.pagination);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load products.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [q, category, availability, minPriceParam, maxPriceParam, sort, page, limit]);

  const updateParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    if (!('page' in updates)) {
      next.delete('page');
    }
    setSearchParams(next);
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    updateParams({ q: searchInput.trim() || null });
  };

  const handlePriceApply = (e: FormEvent) => {
    e.preventDefault();
    updateParams({
      minPrice: minPriceInput.trim() || null,
      maxPrice: maxPriceInput.trim() || null
    });
  };

  const clearAllFilters = () => {
    setSearchInput('');
    setMinPriceInput('');
    setMaxPriceInput('');
    setSearchParams(new URLSearchParams());
  };

  const hasActiveFilters = Boolean(q || category || availability || minPriceParam || maxPriceParam || sort !== 'newest');

  return (
    <PublicLayout>
      <div className="border-b border-line-subtle bg-sidebar/50">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-accent">
            Catalog
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-ink">Products</h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-secondary">
            Search by product name, SKU, brand, or searchable specification attributes. All prices and availability statuses are informational.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Search & Toolbar */}
        <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <form onSubmit={handleSearchSubmit} className="flex w-full max-w-lg gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search title, SKU, or attribute..."
                aria-label="Search products"
                className="block w-full rounded-md border border-line bg-input py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
              />
            </div>
            <Button type="submit" variant="primary">
              Search
            </Button>
          </form>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => setFiltersOpen((v) => !v)}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters
            </Button>

            <div className="flex items-center gap-2">
              <label htmlFor="sort-select" className="text-xs font-medium text-ink-muted">
                Sort
              </label>
              <select
                id="sort-select"
                value={sort}
                onChange={(e) => updateParams({ sort: e.target.value === 'newest' ? null : e.target.value })}
                className="rounded-md border border-line bg-input px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
              >
                <option value="newest">Newest</option>
                <option value="name_asc">Name (A–Z)</option>
                <option value="name_desc">Name (Z–A)</option>
                <option value="price_asc">Price (Low–High, published only)</option>
                <option value="price_desc">Price (High–Low, published only)</option>
              </select>
            </div>

            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearAllFilters}>
                <X className="h-3.5 w-3.5" />
                Clear filters
              </Button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
          {/* Filters Sidebar */}
          <aside className={`lg:col-span-3 ${filtersOpen ? 'block' : 'hidden'} lg:block`}>
            <div className="sticky top-20 space-y-6 rounded-lg border border-line bg-surface p-5">
              <div>
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  Category
                </h2>
                <div className="mt-3 space-y-1">
                  <button
                    type="button"
                    onClick={() => updateParams({ category: null })}
                    className={`flex w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                      !category
                        ? 'border-accent/25 bg-accent/10 font-medium text-mint'
                        : 'border-transparent text-ink-secondary hover:bg-elevated hover:text-ink'
                    }`}
                  >
                    <span>All categories</span>
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => updateParams({ category: cat.slug })}
                      className={`flex w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                        category === cat.slug
                          ? 'border-accent/25 bg-accent/10 font-medium text-mint'
                          : 'border-transparent text-ink-secondary hover:bg-elevated hover:text-ink'
                      }`}
                    >
                      <span className="truncate">{cat.name}</span>
                      <span className="ml-2 font-mono text-[10px] text-ink-muted tabular-nums">
                        {cat.productCount ?? 0}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-line-subtle pt-5">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  Availability
                </h2>
                <div className="mt-3 space-y-2">
                  {[
                    { value: '', label: 'Any availability' },
                    { value: 'AVAILABLE', label: 'Available' },
                    { value: 'ON_REQUEST', label: 'On Request' },
                    { value: 'UNAVAILABLE', label: 'Unavailable' }
                  ].map((opt) => (
                    <label key={opt.value} className="flex cursor-pointer items-center gap-2 text-xs text-ink-secondary hover:text-ink">
                      <input
                        type="radio"
                        name="availability-filter"
                        checked={availability === opt.value}
                        onChange={() => updateParams({ availability: opt.value || null })}
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="border-t border-line-subtle pt-5">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  Published Price ({site?.defaultCurrency || 'PKR'})
                </h2>
                <p className="mt-1 text-[11px] text-ink-muted">
                  Filters only products with publicly visible fixed prices.
                </p>
                <form onSubmit={handlePriceApply} className="mt-3 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="Min"
                      aria-label="Minimum price"
                      value={minPriceInput}
                      onChange={(e) => setMinPriceInput(e.target.value)}
                      className="w-full rounded-md border border-line bg-input px-2.5 py-1.5 font-mono text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                    />
                    <input
                      type="number"
                      min="0"
                      step="any"
                      placeholder="Max"
                      aria-label="Maximum price"
                      value={maxPriceInput}
                      onChange={(e) => setMaxPriceInput(e.target.value)}
                      className="w-full rounded-md border border-line bg-input px-2.5 py-1.5 font-mono text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                    />
                  </div>
                  <Button type="submit" variant="outline" size="sm" className="w-full">
                    Apply price range
                  </Button>
                </form>
              </div>
            </div>
          </aside>

          {/* Product Grid */}
          <div className="lg:col-span-9">
            <div className="mb-4 flex items-center justify-between font-mono text-[11px] text-ink-muted">
              <span>
                {loading
                  ? 'Loading catalog...'
                  : `${pagination.total} ${pagination.total === 1 ? 'product' : 'products'} found`}
              </span>
              <span className="tabular-nums">
                Page {pagination.page} / {pagination.totalPages}
              </span>
            </div>

            {error && (
              <Alert variant="error" className="mb-6">
                {error}
              </Alert>
            )}

            {loading ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="overflow-hidden rounded-lg border border-line bg-surface">
                    <Skeleton className="aspect-[4/3] w-full rounded-none" />
                    <div className="space-y-3 p-4">
                      <Skeleton className="h-3 w-20" />
                      <Skeleton className="h-5 w-3/4" />
                      <Skeleton className="h-4 w-1/3" />
                    </div>
                  </div>
                ))}
              </div>
            ) : products.length === 0 ? (
              <EmptyState
                icon={<PackageSearch className="h-5 w-5" />}
                title="No matching products"
                description={
                  hasActiveFilters
                    ? 'Try adjusting or clearing your search terms and filter criteria.'
                    : 'No products have been published to the catalog yet.'
                }
                action={
                  hasActiveFilters ? (
                    <Button variant="outline" onClick={clearAllFilters}>
                      Clear all filters
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {products.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
                <div className="mt-10">
                  <Pagination
                    page={pagination.page}
                    totalPages={pagination.totalPages}
                    onPageChange={(nextPage) => updateParams({ page: String(nextPage) })}
                  />
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
