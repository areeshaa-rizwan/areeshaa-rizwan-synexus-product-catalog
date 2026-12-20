import { useCallback, useEffect, useState } from 'react';
import { Check, Upload, Image as ImageIcon } from 'lucide-react';
import { apiRequest, buildQueryString } from '../../lib/api';
import type { AdminMediaAssetDTO } from '../../types/api';
import { Alert, Button, Input, Modal, Skeleton } from '../ui';
import { useToast } from '../../context/ToastContext';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

export async function uploadImageViaCloudinary(file: File, defaultAltText: string): Promise<AdminMediaAssetDTO> {
  if (/\.svgz?$/i.test(file.name) || file.type === 'image/svg+xml') {
    throw new Error('SVG files are not permitted for security reasons. Upload JPEG, PNG, or WebP.');
  }
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error('Only JPEG, PNG, and WebP images are permitted.');
  }
  if (file.size > MAX_BYTES) {
    throw new Error('Image exceeds the 5 MB maximum file size.');
  }

  // Step 1: Request backend signed upload intent
  const intentRes = await apiRequest<{
    success: true;
    data: {
      intentId: string;
      upload: {
        cloudName: string;
        apiKey: string;
        folder: string;
        publicId: string;
        timestamp: number;
        signature: string;
        allowedFormats: string;
        uploadUrl: string;
      };
    };
  }>('/admin/media/intents', {
    method: 'POST',
    body: {
      filename: file.name,
      mimeType: file.type,
      bytes: file.size
    }
  });

  const { intentId, upload } = intentRes.data;

  // Step 2: Direct upload to Cloudinary using signed params (API secret never touches browser)
  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', upload.apiKey);
  formData.append('timestamp', String(upload.timestamp));
  formData.append('signature', upload.signature);
  formData.append('folder', upload.folder);
  formData.append('public_id', upload.publicId);
  formData.append('allowed_formats', upload.allowedFormats);
  formData.append('overwrite', 'false');

  const cloudRes = await fetch(upload.uploadUrl, {
    method: 'POST',
    body: formData
  });
  if (!cloudRes.ok) {
    throw new Error('Cloudinary upload failed. Please try again.');
  }

  // Step 3: Verify completion with backend (checks format, bytes, dimensions)
  const completeRes = await apiRequest<{ success: true; data: AdminMediaAssetDTO }>(
    `/admin/media/intents/${intentId}/complete`,
    {
      method: 'POST',
      body: { defaultAltText }
    }
  );
  return completeRes.data;
}

export function MediaPicker({
  open,
  onClose,
  onSelect,
  title = 'Select Media Asset'
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (asset: AdminMediaAssetDTO) => void;
  title?: string;
}) {
  const { error, success } = useToast();
  const [assets, setAssets] = useState<AdminMediaAssetDTO[]>([]);
  const [cloudinaryConfigured, setCloudinaryConfigured] = useState(true);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadAlt, setUploadAlt] = useState('');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = buildQueryString({ q: search.trim() || undefined, page: 1, limit: 48 });
      const res = await apiRequest<{
        success: true;
        data: AdminMediaAssetDTO[];
        meta?: { cloudinaryConfigured: boolean };
      }>(`/admin/media${qs}`);
      setAssets(res.data);
      if (res.meta) setCloudinaryConfigured(res.meta.cloudinaryConfigured);
    } catch (err) {
      error(err instanceof Error ? err.message : 'Unable to load media library.');
    } finally {
      setLoading(false);
    }
  }, [search, error]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    try {
      const asset = await uploadImageViaCloudinary(file, uploadAlt.trim() || file.name);
      success('Image uploaded and verified.');
      setUploadAlt('');
      onSelect(asset);
      onClose();
    } catch (err) {
      error(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-4xl">
      <div className="space-y-5">
        {!cloudinaryConfigured && (
          <Alert variant="warning" title="Cloudinary not configured">
            New uploads are disabled until Cloudinary credentials are set on the server. You can still select existing ready images from the library below.
          </Alert>
        )}

        <div className="flex flex-col gap-3 rounded-lg border border-line bg-inset p-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Input
              label="Default Alt Text (for new upload)"
              placeholder="Describe the image clearly for accessibility"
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
            <span>{uploading ? 'Uploading...' : 'Upload JPEG / PNG / WebP'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              disabled={uploading || !cloudinaryConfigured}
              onChange={handleFileChange}
            />
          </label>
        </div>

        <div className="flex items-center gap-2">
          <Input
            placeholder="Filter media by filename or alt text..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-sm"
          />
          <Button variant="outline" size="sm" onClick={() => void load()}>
            Refresh
          </Button>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="aspect-[4/3] w-full" />
            ))}
          </div>
        ) : assets.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-line bg-inset py-12 text-center text-xs text-ink-secondary">
            <ImageIcon className="mb-2 h-6 w-6 text-ink-muted" />
            No ready media assets found.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {assets.map((asset) => (
              <button
                key={asset.id}
                type="button"
                onClick={() => {
                  onSelect(asset);
                  onClose();
                }}
                className="group relative overflow-hidden rounded-lg border border-line bg-inset text-left transition-colors hover:border-accent cursor-pointer"
              >
                <div className="aspect-[4/3] overflow-hidden bg-canvas">
                  <img
                    src={asset.url}
                    alt={asset.defaultAltText || asset.originalFilename}
                    loading="lazy"
                    className="h-full w-full object-cover transition-opacity group-hover:opacity-90"
                  />
                </div>
                <div className="p-2.5">
                  <p className="truncate text-xs font-medium text-ink">
                    {asset.originalFilename || asset.publicId}
                  </p>
                  <p className="truncate font-mono text-[10px] text-ink-muted">
                    {asset.format.toUpperCase()} &middot; {asset.width}&times;{asset.height}
                  </p>
                </div>
                <span className="absolute right-2 top-2 hidden h-6 w-6 items-center justify-center rounded-md bg-accent text-[#0b0f0e] group-hover:flex">
                  <Check className="h-3.5 w-3.5" />
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}
