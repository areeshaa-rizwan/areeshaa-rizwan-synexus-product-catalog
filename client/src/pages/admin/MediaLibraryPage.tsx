import { useCallback, useEffect, useState } from 'react';
import { Image as ImageIcon, Pencil, RefreshCw, Trash2, Upload } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { uploadImageViaCloudinary } from '../../components/admin/MediaPicker';
import { Alert, Badge, Button, ConfirmDialog, EmptyState, Input, Modal, Pagination, Skeleton } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiRequest, buildQueryString } from '../../lib/api';
import type { AdminMediaAssetDTO, PaginationMeta } from '../../types/api';

interface CleanupJobDTO {
  id: string;
  status: string;
  publicId: string;
  attempts: number;
  maxAttempts: number;
  lastError: string | null;
  createdAt: string | null;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function MediaLibraryPage() {
  const { user } = useAuth();
  const { success, error: showError } = useToast();
  const [assets, setAssets] = useState<AdminMediaAssetDTO[]>([]);
  const [jobs, setJobs] = useState<CleanupJobDTO[]>([]);
  const [reconciling, setReconciling] = useState(false);
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, limit: 24, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [cloudinaryConfigured, setCloudinaryConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadAlt, setUploadAlt] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AdminMediaAssetDTO | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminMediaAssetDTO | null>(null);
  const [editAltText, setEditAltText] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = buildQueryString({ page, limit: 24 });
      const [res, jobsRes] = await Promise.all([
        apiRequest<{
          success: true;
          data: AdminMediaAssetDTO[];
          pagination: PaginationMeta;
          meta?: { cloudinaryConfigured: boolean };
        }>(`/admin/media${qs}`),
        apiRequest<{ success: true; data: CleanupJobDTO[] }>('/admin/media/jobs').catch(() => ({
          success: true as const,
          data: [] as CleanupJobDTO[]
        }))
      ]);
      setAssets(res.data);
      setJobs(jobsRes.data);
      setPagination(res.pagination);
      if (res.meta) setCloudinaryConfigured(res.meta.cloudinaryConfigured);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to load media assets.');
    } finally {
      setLoading(false);
    }
  }, [page, showError]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      await uploadImageViaCloudinary(file, uploadAlt.trim() || file.name);
      success('Image uploaded, verified, and saved to library.');
      setUploadAlt('');
      await load();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const openEdit = (asset: AdminMediaAssetDTO) => {
    setEditTarget(asset);
    setEditAltText(asset.defaultAltText || '');
  };

  const handleSaveAltText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSavingEdit(true);
    try {
      await apiRequest(`/admin/media/${editTarget.id}`, {
        method: 'PATCH',
        body: { defaultAltText: editAltText.trim() }
      });
      success('Media alt text updated.');
      setEditTarget(null);
      await load();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to update alt text.');
    } finally {
      setSavingEdit(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/admin/media/${deleteTarget.id}`, { method: 'DELETE' });
      success('Image queued for deletion.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to delete image.');
    } finally {
      setDeleting(false);
    }
  };

  const handleRetryJob = async (jobId: string) => {
    try {
      await apiRequest(`/admin/media/jobs/${jobId}/retry`, { method: 'POST' });
      success('Cleanup job queued for retry.');
      await load();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Retry failed.');
    }
  };

  const handleReconcile = async () => {
    setReconciling(true);
    try {
      const res = await apiRequest<{
        success: true;
        data: { expiredIntents: number; orphanAssetsQueued: number };
      }>('/admin/media/reconcile', { method: 'POST' });
      success(
        `Reconciled: ${res.data.expiredIntents} expired intent(s), ${res.data.orphanAssetsQueued} orphan asset(s) queued.`
      );
      await load();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Reconciliation failed.');
    } finally {
      setReconciling(false);
    }
  };

  return (
    <AdminLayout
      title="Media Library"
      subtitle="Signed Cloudinary uploads (JPEG, PNG, WebP · max 5 MB · max 8,000 px)"
    >
      {!cloudinaryConfigured && (
        <Alert variant="warning" title="Cloudinary not configured" className="mb-5">
          Set <code className="font-mono text-xs">CLOUDINARY_CLOUD_NAME</code>,{' '}
          <code className="font-mono text-xs">CLOUDINARY_API_KEY</code>, and{' '}
          <code className="font-mono text-xs">CLOUDINARY_API_SECRET</code> in{' '}
          <code className="font-mono text-xs">server/.env</code> to enable live uploads. SVG files and remote URLs are rejected for security.
        </Alert>
      )}

      <div className="mb-6 flex flex-col gap-3 rounded-lg border border-line bg-surface p-5 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Input
            label="Default Alt Text"
            placeholder="Descriptive text for the next uploaded image"
            value={uploadAlt}
            onChange={(e) => setUploadAlt(e.target.value)}
          />
        </div>
        <label
          className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-md bg-accent px-4 py-2 text-xs font-semibold text-[#0b0f0e] transition-colors hover:bg-accent-hover ${
            uploading || !cloudinaryConfigured ? 'pointer-events-none opacity-45' : ''
          }`}
        >
          <Upload className="h-4 w-4" />
          <span>{uploading ? 'Uploading...' : 'Upload Image'}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            disabled={uploading || !cloudinaryConfigured}
            onChange={handleUpload}
          />
        </label>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="aspect-[4/3] w-full" />
          ))}
        </div>
      ) : assets.length === 0 ? (
        <EmptyState
          icon={<ImageIcon className="h-5 w-5" />}
          title="No media assets yet"
          description="Upload JPEG, PNG, or WebP images to attach to products, categories, or site branding."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {assets.map((asset) => (
              <div
                key={asset.id}
                className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface transition-colors hover:border-line-strong"
              >
                <div className="aspect-[4/3] bg-canvas">
                  <img
                    src={asset.url}
                    alt={asset.defaultAltText || asset.originalFilename}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col p-3.5 text-xs">
                  <p className="truncate font-medium text-ink">
                    {asset.originalFilename || asset.publicId}
                  </p>
                  <p className="mt-1 font-mono text-[10px] text-ink-muted">
                    {asset.format.toUpperCase()} &middot; {asset.width}&times;{asset.height} &middot;{' '}
                    {formatBytes(asset.bytes)}
                  </p>
                  <div className="mt-auto flex items-center justify-between pt-3">
                    <Badge tone={(asset.referenceCount ?? 0) > 0 ? 'teal' : 'slate'}>
                      {(asset.referenceCount ?? 0) > 0
                        ? `Used in ${asset.referenceCount}`
                        : 'Unused'}
                    </Badge>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(asset)}
                        title="Edit default alt text"
                        className="rounded-md border border-transparent p-1.5 text-ink-secondary hover:border-line hover:bg-elevated hover:text-ink cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(asset)}
                        disabled={(asset.referenceCount ?? 0) > 0}
                        title={
                          (asset.referenceCount ?? 0) > 0
                            ? 'Remove all references before deleting'
                            : 'Delete image'
                        }
                        className="rounded-md border border-transparent p-1.5 text-[#eba0a0] hover:border-danger/30 hover:bg-danger/10 disabled:cursor-not-allowed disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-8">
            <Pagination page={pagination.page} totalPages={pagination.totalPages} onPageChange={setPage} />
          </div>
        </>
      )}

      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit Media Alt Text"
        description={editTarget?.originalFilename || editTarget?.publicId}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveAltText} className="space-y-4">
          {editTarget && (
            <div className="overflow-hidden rounded-md border border-line bg-canvas">
              <img
                src={editTarget.url}
                alt={editAltText || editTarget.originalFilename}
                className="aspect-[16/9] w-full object-contain"
              />
            </div>
          )}
          <Input
            label="Default Alt Text"
            placeholder="Describe this image for accessibility and SEO"
            maxLength={300}
            value={editAltText}
            onChange={(e) => setEditAltText(e.target.value)}
            hint="Used as the default alt text when attaching this image to products or settings."
          />
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" loading={savingEdit}>
              Save Alt Text
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
        loading={deleting}
        destructive
        title="Delete media asset?"
        description="This will remove the image from the media library and queue remote Cloudinary cleanup."
        confirmLabel="Delete Image"
      />

      <section className="mt-8 overflow-hidden rounded-lg border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle bg-inset px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-ink">Cleanup Jobs &amp; Reconciliation</h2>
            <p className="text-[11px] text-ink-muted">
              Background Cloudinary deletions with automatic retry and manual recovery.
            </p>
          </div>
          {user?.role === 'OWNER' && (
            <Button variant="outline" size="sm" loading={reconciling} onClick={() => void handleReconcile()}>
              <RefreshCw className="h-3.5 w-3.5" />
              Run Reconciliation
            </Button>
          )}
        </div>
        {jobs.length === 0 ? (
          <p className="px-5 py-6 text-xs text-ink-muted">No cleanup jobs recorded.</p>
        ) : (
          <ul className="divide-y divide-line-subtle text-xs">
            {jobs.map((job) => (
              <li key={job.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate font-mono text-[11px] text-ink">{job.publicId || job.id}</p>
                  {job.lastError && <p className="mt-0.5 text-[11px] text-[#eba0a0]">{job.lastError}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    tone={
                      job.status === 'COMPLETED'
                        ? 'emerald'
                        : job.status === 'FAILED'
                          ? 'rose'
                          : job.status === 'PENDING'
                            ? 'amber'
                            : 'slate'
                    }
                  >
                    {job.status} ({job.attempts}/{job.maxAttempts})
                  </Badge>
                  {(job.status === 'FAILED' || job.status === 'SKIPPED') && (
                    <Button variant="outline" size="sm" onClick={() => void handleRetryJob(job.id)}>
                      Retry
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </AdminLayout>
  );
}
