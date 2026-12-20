import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { FolderTree, Plus, Edit, Trash2, ImagePlus } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { MediaPicker } from '../../components/admin/MediaPicker';
import { Alert, Badge, Button, EmptyState, Input, Modal, Select, Skeleton, Textarea } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { ApiError, apiRequest } from '../../lib/api';
import type { AdminCategoryDTO, AdminMediaAssetDTO } from '../../types/api';

export function CategoriesPage() {
  const { success, error: showError } = useToast();
  const [categories, setCategories] = useState<AdminCategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCategoryDTO | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [displayOrder, setDisplayOrder] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [selectedImage, setSelectedImage] = useState<{ id: string; url: string; alt: string } | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AdminCategoryDTO | null>(null);
  const [reassignTo, setReassignTo] = useState('');
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ success: true; data: AdminCategoryDTO[] }>('/admin/categories');
      setCategories(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load categories.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSlug('');
    setDescription('');
    setDisplayOrder(String(categories.length + 1));
    setIsActive(true);
    setSelectedImage(null);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (cat: AdminCategoryDTO) => {
    setEditing(cat);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description);
    setDisplayOrder(String(cat.displayOrder));
    setIsActive(cat.isActive);
    setSelectedImage(
      cat.image ? { id: cat.image.id, url: cat.image.url, alt: cat.image.defaultAltText } : null
    );
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const body = {
        name: name.trim(),
        ...(slug.trim() ? { slug: slug.trim() } : {}),
        description: description.trim(),
        displayOrder: Number.parseInt(displayOrder, 10) || 0,
        isActive,
        imageId: selectedImage?.id ?? null
      };
      if (editing) {
        await apiRequest(`/admin/categories/${editing.id}`, { method: 'PATCH', body });
        success('Category updated.');
      } else {
        await apiRequest('/admin/categories', { method: 'POST', body });
        success('Category created.');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Failed to save category.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const qs = deleteTarget.dependencies.total > 0 && reassignTo ? `?reassignTo=${reassignTo}` : '';
      await apiRequest(`/admin/categories/${deleteTarget.id}${qs}`, { method: 'DELETE' });
      success(`Deleted "${deleteTarget.name}".`);
      setDeleteTarget(null);
      setReassignTo('');
      await load();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to delete category.');
    } finally {
      setDeleting(false);
    }
  };

  const replacementOptions = deleteTarget
    ? categories.filter(
        (c) =>
          c.id !== deleteTarget.id &&
          (deleteTarget.dependencies.published === 0 || c.isActive)
      )
    : [];

  return (
    <AdminLayout
      title="Categories"
      subtitle="Flat product categories with dependency protection"
      actions={
        <Button variant="primary" size="sm" onClick={openCreate}>
          <Plus className="h-3.5 w-3.5" />
          New Category
        </Button>
      }
    >
      {error && (
        <Alert variant="error" className="mb-5">
          {error}
        </Alert>
      )}

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <EmptyState
          icon={<FolderTree className="h-5 w-5" />}
          title="No categories yet"
          description="Create at least one active category before creating and publishing products."
          action={<Button onClick={openCreate}>Create Category</Button>}
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-line-subtle text-left text-sm">
              <thead className="bg-inset text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Slug</th>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Dependencies</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {categories.map((cat) => (
                  <tr key={cat.id} className="transition-colors hover:bg-elevated/60">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {cat.image?.url ? (
                          <img
                            src={cat.image.url}
                            alt={cat.name}
                            className="h-9 w-12 rounded border border-line bg-canvas object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-12 items-center justify-center rounded border border-line-subtle bg-inset text-ink-muted">
                            <FolderTree className="h-4 w-4" />
                          </div>
                        )}
                        <span className="font-medium text-ink">{cat.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-secondary">{cat.slug}</td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-secondary tabular-nums">{cat.displayOrder}</td>
                    <td className="px-4 py-3 text-xs text-ink-secondary">
                      {cat.dependencies.total === 0 ? (
                        <span className="text-ink-muted">None</span>
                      ) : (
                        <span className="font-mono text-[11px]">
                          {cat.dependencies.published} pub &middot; {cat.dependencies.draft} draft &middot;{' '}
                          {cat.dependencies.archived} arch
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={cat.isActive ? 'emerald' : 'slate'}>
                        {cat.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(cat)}
                          className="rounded-md border border-line bg-inset p-1.5 text-ink-secondary hover:border-line-strong hover:text-ink cursor-pointer"
                          title="Edit category"
                        >
                          <Edit className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteTarget(cat);
                            setReassignTo('');
                          }}
                          className="rounded-md border border-danger/30 bg-danger/10 p-1.5 text-[#eba0a0] hover:bg-danger/20 cursor-pointer"
                          title="Delete category"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Category' : 'New Category'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && <Alert variant="error">{formError}</Alert>}
          <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} />
          <Input
            label="Slug (optional)"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            hint="Leave blank to derive automatically from the name."
            className="font-mono text-xs"
          />
          <Textarea
            label="Description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Display Order"
              type="number"
              min="0"
              value={displayOrder}
              onChange={(e) => setDisplayOrder(e.target.value)}
            />
            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-ink-secondary">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span>Active</span>
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-ink-secondary">Category Image (optional)</p>
            <div className="flex items-center gap-3">
              {selectedImage && (
                <img
                  src={selectedImage.url}
                  alt={selectedImage.alt || name}
                  className="h-12 w-16 rounded border border-line bg-canvas object-cover"
                />
              )}
              <Button variant="outline" size="sm" onClick={() => setPickerOpen(true)}>
                <ImagePlus className="h-3.5 w-3.5" />
                {selectedImage ? 'Change Image' : 'Select Image'}
              </Button>
              {selectedImage && (
                <Button variant="ghost" size="sm" onClick={() => setSelectedImage(null)}>
                  Remove
                </Button>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-line-subtle pt-4">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {editing ? 'Save Changes' : 'Create Category'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Dependency-Aware Delete Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Delete "${deleteTarget?.name ?? ''}"?`}
        maxWidth="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            {deleteTarget.dependencies.total > 0 ? (
              <>
                <Alert variant="warning">
                  {deleteTarget.dependencies.total} product
                  {deleteTarget.dependencies.total === 1 ? '' : 's'} currently reference this category (
                  {deleteTarget.dependencies.published} published, {deleteTarget.dependencies.draft} draft,{' '}
                  {deleteTarget.dependencies.archived} archived). Select a replacement category to reassign them before deletion.
                </Alert>
                <Select
                  label="Reassign Products To"
                  required
                  value={reassignTo}
                  onChange={(e) => setReassignTo(e.target.value)}
                >
                  <option value="">Choose replacement category...</option>
                  {replacementOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.name} {!opt.isActive ? '(Inactive)' : ''}
                    </option>
                  ))}
                </Select>
              </>
            ) : (
              <p className="text-sm text-ink-secondary">
                No products reference this category. It can be safely deleted.
              </p>
            )}

            <div className="flex justify-end gap-2 border-t border-line-subtle pt-4">
              <Button variant="outline" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                loading={deleting}
                disabled={deleteTarget.dependencies.total > 0 && !reassignTo}
                onClick={() => void handleDelete()}
              >
                {deleteTarget.dependencies.total > 0 ? 'Reassign & Delete' : 'Delete Category'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <MediaPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(asset: AdminMediaAssetDTO) =>
          setSelectedImage({ id: asset.id, url: asset.url, alt: asset.defaultAltText })
        }
      />
    </AdminLayout>
  );
}
