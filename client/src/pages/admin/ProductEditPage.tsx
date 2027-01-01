import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Archive, CheckCircle2, ExternalLink, Eye, RotateCcw, Trash2 } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { ProductForm, type ProductFormValues } from '../../components/admin/ProductForm';
import { AvailabilityBadge, ProductStatusBadge } from '../../components/admin/StatusBadge';
import { Alert, Button, ConfirmDialog, Modal, Skeleton } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ApiError, apiRequest } from '../../lib/api';
import { formatMinorUnits } from '../../lib/money';
import type { AdminCategoryDTO, AdminProductDTO } from '../../types/api';

export function ProductEditPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { success, error: showError } = useToast();
  const navigate = useNavigate();

  const [product, setProduct] = useState<AdminProductDTO | null>(null);
  const [categories, setCategories] = useState<AdminCategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [lifecycleLoading, setLifecycleLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [confirmType, setConfirmType] = useState<'archive' | 'purge' | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setServerError(null);
    try {
      const [prodRes, catRes] = await Promise.all([
        apiRequest<{ success: true; data: AdminProductDTO }>(`/admin/products/${id}`),
        apiRequest<{ success: true; data: AdminCategoryDTO[] }>('/admin/categories')
      ]);
      setProduct(prodRes.data);
      setCategories(catRes.data);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to load product.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (values: ProductFormValues) => {
    if (!product) return;
    setSubmitting(true);
    setServerError(null);
    setFieldErrors({});
    try {
      const res = await apiRequest<{ success: true; data: AdminProductDTO }>(
        `/admin/products/${product.id}`,
        {
          method: 'PATCH',
          ifMatch: product.version,
          body: {
            title: values.title,
            slug: values.slug || undefined,
            sku: values.sku || null,
            categoryId: values.categoryId,
            brand: values.brand,
            description: values.description,
            specifications: values.specifications,
            priceMode: values.priceMode,
            priceAmountMinor: values.priceAmountMinor,
            currency: values.currency,
            availability: values.availability,
            images: values.images.map(({ assetId, altText, order, isCover }) => ({
              assetId,
              altText,
              order,
              isCover
            })),
            isFeatured: values.isFeatured
          }
        }
      );
      setProduct(res.data);
      success(`Saved changes (v${res.data.version}).`);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
      } else {
        setServerError('Unable to save changes.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const runLifecycle = async (action: 'publish' | 'unpublish' | 'restore' | 'archive' | 'purge') => {
    if (!product) return;
    setLifecycleLoading(true);
    setServerError(null);
    setFieldErrors({});
    try {
      if (action === 'archive') {
        const res = await apiRequest<{ success: true; data: AdminProductDTO }>(
          `/admin/products/${product.id}`,
          { method: 'DELETE', ifMatch: product.version }
        );
        setProduct(res.data);
        success('Product archived.');
      } else if (action === 'purge') {
        await apiRequest(`/admin/products/${product.id}/purge`, { method: 'POST' });
        success('Product permanently deleted.');
        navigate('/admin/products');
        return;
      } else {
        const res = await apiRequest<{ success: true; data: AdminProductDTO }>(
          `/admin/products/${product.id}/${action}`,
          { method: 'POST', ifMatch: product.version }
        );
        setProduct(res.data);
        success(
          action === 'publish'
            ? 'Product published and live on the catalog.'
            : action === 'unpublish'
              ? 'Product moved back to draft.'
              : 'Product restored to draft.'
        );
      }
      setConfirmType(null);
    } catch (err) {
      if (err instanceof ApiError) {
        setServerError(err.message);
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
        showError(err.message);
      } else {
        showError('Action failed.');
      }
    } finally {
      setLifecycleLoading(false);
    }
  };

  return (
    <AdminLayout
      title={product ? product.title : 'Edit Product'}
      subtitle={product ? `Version ${product.version} · Slug: ${product.slug}` : 'Loading...'}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {product && <ProductStatusBadge status={product.status} />}
          {product && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const ordered = [...product.images].sort((a, b) => a.order - b.order);
                const coverIdx = ordered.findIndex((img) => img.isCover);
                setPreviewIndex(coverIdx >= 0 ? coverIdx : 0);
                setPreviewOpen(true);
              }}
            >
              <Eye className="h-3.5 w-3.5" />
              Preview
            </Button>
          )}
          {product?.status === 'PUBLISHED' && (
            <Link
              to={`/products/${product.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary hover:border-line-strong hover:text-ink"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              View Live
            </Link>
          )}
          <Link
            to="/admin/products"
            className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary hover:border-line-strong hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </Link>
        </div>
      }
    >
      {loading ? (
        <Skeleton className="h-96 w-full" />
      ) : !product ? (
        <Alert variant="error">{serverError || 'Product not found.'}</Alert>
      ) : (
        <div className="space-y-5">
          {/* Lifecycle Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-inset px-5 py-3">
            <p className="text-xs text-ink-secondary">
              {product.status === 'DRAFT' && 'Draft products are private. Save your changes, then publish when ready.'}
              {product.status === 'PUBLISHED' && 'This product is currently visible in the public catalog.'}
              {product.status === 'ARCHIVED' && 'Archived products are hidden publicly. Restore to draft to edit and republish.'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {product.status === 'DRAFT' && (
                <Button variant="primary" size="sm" loading={lifecycleLoading} onClick={() => void runLifecycle('publish')}>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Publish
                </Button>
              )}
              {product.status === 'PUBLISHED' && (
                <Button variant="outline" size="sm" loading={lifecycleLoading} onClick={() => void runLifecycle('unpublish')}>
                  Move to Draft
                </Button>
              )}
              {product.status !== 'ARCHIVED' ? (
                <Button variant="outline" size="sm" onClick={() => setConfirmType('archive')}>
                  <Archive className="h-3.5 w-3.5" />
                  Archive
                </Button>
              ) : (
                <>
                  <Button variant="accent" size="sm" loading={lifecycleLoading} onClick={() => void runLifecycle('restore')}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restore to Draft
                  </Button>
                  {user?.role === 'OWNER' && (
                    <Button variant="danger" size="sm" onClick={() => setConfirmType('purge')}>
                      <Trash2 className="h-3.5 w-3.5" />
                      Purge Permanently
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>

          <ProductForm
            key={`${product.id}-${product.version}`}
            initialProduct={product}
            categories={categories}
            onSubmit={handleSave}
            submitting={submitting}
            serverError={serverError}
            fieldErrors={fieldErrors}
            submitLabel="Save Changes"
          />

          <ConfirmDialog
            open={Boolean(confirmType)}
            onClose={() => setConfirmType(null)}
            onConfirm={() => void runLifecycle(confirmType!)}
            loading={lifecycleLoading}
            destructive={confirmType === 'purge'}
            title={confirmType === 'purge' ? 'Permanently delete product?' : 'Archive product?'}
            description={
              confirmType === 'purge'
                ? `This will permanently remove "${product.title}" from the database and cannot be undone.`
                : `"${product.title}" will be hidden from the public website and can be restored to draft later.`
            }
            confirmLabel={confirmType === 'purge' ? 'Permanently Delete' : 'Archive'}
          />

          <Modal
            open={previewOpen}
            onClose={() => setPreviewOpen(false)}
            title={`Preview: ${product.title}`}
            description="Public storefront preview (respects price visibility rules). Draft content remains private until published."
            maxWidth="max-w-3xl"
          >
            {(() => {
              const gallery = [...product.images]
                .sort((a, b) => a.order - b.order)
                .filter((img) => Boolean(img.url));
              const activeImage = gallery[previewIndex] ?? (product.coverImage?.url ? product.coverImage : null);
              return (
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div className="space-y-3">
                    <div className="overflow-hidden rounded-lg border border-line bg-canvas">
                      {activeImage?.url ? (
                        <img
                          src={activeImage.url}
                          alt={activeImage.altText || product.title}
                          className="aspect-[4/3] w-full object-cover"
                        />
                      ) : (
                        <div className="flex aspect-[4/3] items-center justify-center text-xs text-ink-muted">
                          No cover image attached
                        </div>
                      )}
                    </div>
                    {gallery.length > 1 && (
                      <div className="grid grid-cols-5 gap-2" role="list" aria-label="Preview gallery thumbnails">
                        {gallery.map((img, idx) => (
                          <button
                            key={`${img.assetId}-${idx}`}
                            type="button"
                            onClick={() => setPreviewIndex(idx)}
                            aria-label={`Preview image ${idx + 1}${img.isCover ? ' (Cover)' : ''}`}
                            aria-current={idx === previewIndex ? 'true' : undefined}
                            className={`overflow-hidden rounded border bg-canvas transition-colors cursor-pointer ${
                              idx === previewIndex
                                ? 'border-accent ring-1 ring-accent/40'
                                : 'border-line hover:border-line-strong'
                            }`}
                          >
                            <img
                              src={img.url!}
                              alt={img.altText || `${product.title} ${idx + 1}`}
                              className="aspect-[4/3] w-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {product.category && (
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                          {product.category.name}
                        </span>
                      )}
                      <AvailabilityBadge status={product.availability} />
                    </div>
                    <h2 className="text-xl font-semibold text-ink">{product.title}</h2>
                    <div className="space-x-3 text-xs text-ink-muted">
                      {product.brand && <span>Brand: {product.brand}</span>}
                      {product.sku && <span className="font-mono">SKU: {product.sku}</span>}
                    </div>
                    <div className="rounded-md border border-line bg-inset px-4 py-3 font-mono text-sm text-ink">
                      {product.priceMode === 'FIXED' && product.priceAmountMinor !== null
                        ? formatMinorUnits(product.priceAmountMinor, product.currency)
                        : product.priceMode === 'ON_REQUEST'
                          ? <span className="font-sans text-ink-secondary">Price on request</span>
                          : <span className="font-sans text-ink-muted">Contact for pricing (hidden publicly)</span>}
                    </div>
                    <p className="whitespace-pre-line text-sm leading-relaxed text-ink-secondary">
                      {product.description || 'No description entered yet.'}
                    </p>
                    {product.specifications.length > 0 && (
                      <dl className="divide-y divide-line-subtle overflow-hidden rounded-md border border-line bg-inset text-xs">
                        {product.specifications.map((s, idx) => (
                          <div key={idx} className="grid grid-cols-3 gap-2 px-3 py-2">
                            <dt className="font-medium text-ink-secondary">{s.key}</dt>
                            <dd className="col-span-2 text-ink">{s.value}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </div>
                </div>
              );
            })()}
          </Modal>
        </div>
      )}
    </AdminLayout>
  );
}
