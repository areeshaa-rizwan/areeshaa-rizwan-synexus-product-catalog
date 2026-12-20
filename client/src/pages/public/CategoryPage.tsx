import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ChevronRight, PackageSearch } from 'lucide-react';
import { PublicLayout } from '../../components/public/PublicLayout';
import { ProductCard } from '../../components/public/ProductCard';
import { EmptyState, Pagination, Skeleton } from '../../components/ui';
import { useSite } from '../../context/SiteContext';
import { apiRequest, buildQueryString } from '../../lib/api';
import { useSeo } from '../../lib/seo';
import type { PaginationMeta, PublicCategoryDTO, PublicProductDTO } from '../../types/api';
import { NotFoundPage } from './NotFoundPage';

export function CategoryPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { site } = useSite();

  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);

  const [category, setCategory] = useState<PublicCategoryDTO | null>(null);
  const [products, setProducts] = useState<PublicProductDTO[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, limit: 24, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!slug) return;
      setLoading(true);
      setNotFound(false);
      try {
        const catRes = await apiRequest<{
          success: true;
          redirectTo?: string;
          data: PublicCategoryDTO;
        }>(`/categories/${encodeURIComponent(slug)}`);

        if (cancelled) return;
        if (catRes.redirectTo) {
          navigate(catRes.redirectTo, { replace: true });
          return;
        }
        setCategory(catRes.data);

        const qs = buildQueryString({ category: catRes.data.slug, page, limit: 24 });
        const prodRes = await apiRequest<{
          success: true;
          data: PublicProductDTO[];
          pagination: PaginationMeta;
        }>(`/products${qs}`);
        if (!cancelled) {
          setProducts(prodRes.data);
          setPagination(prodRes.pagination);
        }
      } catch {
        if (!cancelled) setNotFound(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [slug, page, navigate]);

  useSeo({
    title: category
      ? site?.seo.titleTemplate.replace('%s', category.name) || `${category.name} | Synexus Softwares`
      : site?.seo.defaultTitle || 'Category | Synexus Softwares',
    description: category?.description || site?.seo.defaultDescription,
    canonicalPath: category ? `/categories/${category.slug}` : undefined
  });

  if (notFound) {
    return (
      <NotFoundPage
        title="Category not found"
        description="The category you are looking for does not exist or is currently unavailable."
      />
    );
  }

  return (
    <PublicLayout>
      <div className="border-b border-line-subtle bg-sidebar/50">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-xs text-ink-muted">
            <Link to="/" className="hover:text-accent">
              Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <Link to="/products" className="hover:text-accent">
              Products
            </Link>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="font-medium text-ink-secondary">{category?.name ?? '...'}</span>
          </nav>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">
            {category?.name ?? <Skeleton className="h-8 w-56" />}
          </h1>
          {category?.description && (
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-secondary">
              {category.description}
            </p>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="overflow-hidden rounded-lg border border-line bg-surface">
                <Skeleton className="aspect-[4/3] w-full rounded-none" />
                <div className="space-y-3 p-4">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            icon={<PackageSearch className="h-5 w-5" />}
            title="No published products in this category"
            description="Check back soon or browse all available products in our catalog."
            action={
              <Link
                to="/products"
                className="inline-flex items-center rounded-md bg-accent px-4 py-2 text-xs font-semibold text-[#0b0f0e] hover:bg-accent-hover"
              >
                Browse all products
              </Link>
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
            <div className="mt-10">
              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                onPageChange={(nextPage) => setSearchParams({ page: String(nextPage) })}
              />
            </div>
          </>
        )}
      </div>
    </PublicLayout>
  );
}
