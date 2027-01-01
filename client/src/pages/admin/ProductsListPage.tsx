import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, Package, Plus, Search, Trash2, Edit, Archive, RotateCcw } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { AvailabilityBadge, ProductStatusBadge } from '../../components/admin/StatusBadge';
import { Alert, Button, ConfirmDialog, EmptyState, Modal, Pagination, Skeleton } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiRequest, buildQueryString, getExportUrl } from '../../lib/api';
import { formatMinorUnits } from '../../lib/money';
import type { AdminCategoryDTO, AdminProductDTO, PaginationMeta } from '../../types/api';

export function ProductsListPage() {
  const { user } = useAuth();
  const { success, error: showError } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const statusFilter = searchParams.get('status') ?? '';
  const categoryFilter = searchParams.get('category') ?? '';
  const qParam = searchParams.get('q') ?? '';
  const page = Math.max(1, Number.parseInt(searchParams.get('page') ?? '1', 10) || 1);

  const [searchInput, setSearchInput] = useState(qParam);
  const [products, setProducts] = useState<AdminProductDTO[]>([]);
  const [categories, setCategories] = useState<AdminCategoryDTO[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, limit: 24, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionTarget, setActionTarget] = useState<{
    product: AdminProductDTO;
    type: 'archive' | 'restore' | 'purge';
  } | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkResults, setBulkResults] = useState<Array<{ id: string; title?: string; success: boolean; status?: string; error?: string }> | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = buildQueryString({
        q: qParam || undefined,
        status: statusFilter || undefined,
        category: categoryFilter || undefined,
        page,
        limit: 20
      });
      const res = await apiRequest<{
        success: true;
        data: AdminProductDTO[];
        pagination: PaginationMeta;
      }>(`/admin/products${qs}`);
      setProducts(res.data);
      setPagination(res.pagination);
      setSelectedIds([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load products.');
    } finally {
      setLoading(false);
    }
  }, [qParam, statusFilter, categoryFilter, page]);

  useEffect(() => {
    apiRequest<{ success: true; data: AdminCategoryDTO[] }>('/admin/categories')
      .then((res) => setCategories(res.data))
      .catch(() => {
        // Non-blocking: category dropdown simply falls back to "All categories"
      });
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const updateFilter = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    if (!('page' in updates)) next.delete('page');
    setSearchParams(next);
  };

  const confirmAction = async () => {
    if (!actionTarget) return;
    setActionLoading(true);
    try {
      const { product, type } = actionTarget;
      if (type === 'archive') {
        await apiRequest(`/admin/products/${product.id}`, {
          method: 'DELETE',
          ifMatch: product.version
        });
        success(`"${product.title}" archived.`);
      } else if (type === 'restore') {
        await apiRequest(`/admin/products/${product.id}/restore`, {
          method: 'POST',
          ifMatch: product.version
        });
        success(`"${product.title}" restored to draft.`);
      } else if (type === 'purge') {
        await apiRequest(`/admin/products/${product.id}/purge`, {
          method: 'POST'
        });
        success(`"${product.title}" permanently deleted.`);
      }
      setActionTarget(null);
      await load();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setActionLoading(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleAll = () => {
    if (selectedIds.length === products.length) setSelectedIds([]);
    else setSelectedIds(products.map((p) => p.id));
  };

  const runBulk = async (action: 'archive' | 'unpublish') => {
    if (selectedIds.length === 0) return;
    setBulkLoading(true);
    try {
      const res = await apiRequest<{
        success: true;
        data: Array<{ id: string; title?: string; success: boolean; status?: string; error?: string }>;
        message: string;
      }>('/admin/products/bulk', {
        method: 'POST',
        body: { action, ids: selectedIds }
      });
      setBulkResults(res.data);
      success(`Bulk ${action}: ${res.message}`);
      await load();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Bulk action failed.');
    } finally {
      setBulkLoading(false);
    }
  };

  return (
    <AdminLayout
      title="Products"
      subtitle="Manage drafts, published listings, and archived records"
      actions={
        <>
          {user?.role === 'OWNER' && (
            <>
              <a
                href={getExportUrl('csv')}
                className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </a>
              <a
                href={getExportUrl('json')}
                className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON
              </a>
            </>
          )}
          <Link
            to="/admin/products/new"
            className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3.5 py-2 text-xs font-semibold text-[#0b0f0e] transition-colors hover:bg-accent-hover"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Product
          </Link>
        </>
      }
    >
      {/* Filters */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateFilter({ q: searchInput.trim() || null });
          }}
          className="flex w-full max-w-md gap-2"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              placeholder="Search title, SKU, or slug..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full rounded-md border border-line bg-input py-1.5 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
            />
          </div>
          <Button type="submit" variant="outline" size="sm">
            Search
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => updateFilter({ category: e.target.value || null })}
            className="rounded-md border border-line bg-input px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
          >
            <option value="">All categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
                {!cat.isActive ? ' (Inactive)' : ''}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap gap-1 rounded-md border border-line-subtle bg-inset p-1">
            {[
              { value: '', label: 'All' },
              { value: 'PUBLISHED', label: 'Published' },
              { value: 'DRAFT', label: 'Draft' },
              { value: 'ARCHIVED', label: 'Archived' }
            ].map((tab) => (
              <button
                key={tab.label}
                type="button"
                onClick={() => updateFilter({ status: tab.value || null })}
                className={`rounded px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  statusFilter === tab.value
                    ? 'bg-accent/16 text-mint'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <Alert variant="error" className="mb-5">
          {error}
        </Alert>
      )}

      {selectedIds.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-accent/35 bg-accent/10 px-4 py-2.5 text-xs">
          <span className="font-medium text-mint">{selectedIds.length} product(s) selected</span>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" loading={bulkLoading} onClick={() => void runBulk('unpublish')}>
              Unpublish Selected
            </Button>
            <Button variant="outline" size="sm" loading={bulkLoading} onClick={() => void runBulk('archive')}>
              Archive Selected
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSelectedIds([])}>
              Clear
            </Button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <EmptyState
          icon={<Package className="h-5 w-5" />}
          title="No products found"
          description="Create your first product listing or adjust your active filters."
          action={
            <Link
              to="/admin/products/new"
              className="inline-flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-xs font-semibold text-[#0b0f0e] hover:bg-accent-hover"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Product
            </Link>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-line-subtle text-left text-sm">
              <thead className="bg-inset text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      aria-label="Select all products on page"
                      checked={products.length > 0 && selectedIds.length === products.length}
                      onChange={toggleAll}
                    />
                  </th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Pricing</th>
                  <th className="px-4 py-3">Availability</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {products.map((p) => (
                  <tr key={p.id} className="transition-colors hover:bg-elevated/60">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label={`Select ${p.title}`}
                        checked={selectedIds.includes(p.id)}
                        onChange={() => toggleSelect(p.id)}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-14 shrink-0 overflow-hidden rounded border border-line bg-canvas">
                          {p.coverImage?.url ? (
                            <img
                              src={p.coverImage.url}
                              alt={p.coverImage.altText || p.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-ink-muted">
                              <Package className="h-4 w-4" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <Link
                            to={`/admin/products/${p.id}/edit`}
                            className="font-medium text-ink transition-colors hover:text-accent"
                          >
                            {p.title}
                          </Link>
                          <p className="font-mono text-[11px] text-ink-muted">
                            {p.sku ? `${p.sku} · ` : ''}v{p.version}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-secondary">
                      {p.category?.name ?? '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink tabular-nums">
                      {p.priceMode === 'FIXED' && p.priceAmountMinor !== null
                        ? formatMinorUnits(p.priceAmountMinor, p.currency)
                        : p.priceMode === 'ON_REQUEST'
                          ? <span className="font-sans text-ink-secondary">On request</span>
                          : <span className="font-sans text-ink-muted">Hidden</span>}
                    </td>
                    <td className="px-4 py-3">
                      <AvailabilityBadge status={p.availability} />
                    </td>
                    <td className="px-4 py-3">
                      <ProductStatusBadge status={p.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          to={`/admin/products/${p.id}/edit`}
                          className="rounded-md border border-line bg-inset p-1.5 text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
                          title="Edit product"
                        >
                          <Edit className="h-3.5 w-3.5" />
                        </Link>
                        {p.status !== 'ARCHIVED' ? (
                          <button
                            type="button"
                            onClick={() => setActionTarget({ product: p, type: 'archive' })}
                            className="rounded-md border border-line bg-inset p-1.5 text-ink-secondary transition-colors hover:border-warning/40 hover:bg-warning/10 hover:text-[#e8a872] cursor-pointer"
                            title="Archive product"
                          >
                            <Archive className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => setActionTarget({ product: p, type: 'restore' })}
                              className="rounded-md border border-accent/30 bg-accent/10 p-1.5 text-accent transition-colors hover:bg-accent/20 cursor-pointer"
                              title="Restore to draft"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                            {user?.role === 'OWNER' && (
                              <button
                                type="button"
                                onClick={() => setActionTarget({ product: p, type: 'purge' })}
                                className="rounded-md border border-danger/30 bg-danger/10 p-1.5 text-[#eba0a0] transition-colors hover:bg-danger/20 cursor-pointer"
                                title="Permanently delete"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pagination.totalPages > 1 && (
            <div className="border-t border-line-subtle bg-inset px-4 py-3">
              <Pagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                onPageChange={(nextPage) => updateFilter({ page: String(nextPage) })}
              />
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(actionTarget)}
        onClose={() => setActionTarget(null)}
        onConfirm={() => void confirmAction()}
        loading={actionLoading}
        destructive={actionTarget?.type === 'purge'}
        title={
          actionTarget?.type === 'archive'
            ? 'Archive product?'
            : actionTarget?.type === 'restore'
              ? 'Restore product to draft?'
              : 'Permanently delete product?'
        }
        description={
          actionTarget?.type === 'archive'
            ? `"${actionTarget.product.title}" will be hidden from public listings and removed from featured items. You can restore it to draft later.`
            : actionTarget?.type === 'restore'
              ? `"${actionTarget?.product.title}" will return to Draft status so you can review and publish it when ready.`
              : `This permanently deletes "${actionTarget?.product.title}" from the database. This action cannot be undone.`
        }
        confirmLabel={
          actionTarget?.type === 'archive'
            ? 'Archive'
            : actionTarget?.type === 'restore'
              ? 'Restore to Draft'
              : 'Permanently Delete'
        }
      />

      <Modal
        open={Boolean(bulkResults)}
        onClose={() => setBulkResults(null)}
        title="Bulk Action Results"
        maxWidth="max-w-lg"
      >
        {bulkResults && (
          <ul className="divide-y divide-line-subtle text-xs">
            {bulkResults.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="font-medium text-ink">{r.title || r.id}</span>
                {r.success ? (
                  <span className="font-medium text-accent">OK ({r.status})</span>
                ) : (
                  <span className="text-[#eba0a0]">{r.error || 'Failed'}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </AdminLayout>
  );
}
