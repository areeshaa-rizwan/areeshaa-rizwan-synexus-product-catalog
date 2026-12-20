import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ImagePlus,
  Plus,
  Star,
  Trash2
} from 'lucide-react';
import type {
  AdminCategoryDTO,
  AdminMediaAssetDTO,
  AdminProductDTO,
  AvailabilityStatus,
  PriceMode
} from '../../types/api';
import { majorToMinor, minorToMajorInput } from '../../lib/money';
import { Alert, Button, Input, Select, Textarea } from '../ui';
import { MediaPicker } from './MediaPicker';

export interface ProductFormValues {
  title: string;
  slug: string;
  sku: string;
  categoryId: string;
  brand: string;
  description: string;
  specifications: Array<{ key: string; value: string; searchable: boolean }>;
  priceMode: PriceMode;
  priceAmountMinor: number | null;
  currency: string;
  availability: AvailabilityStatus;
  images: Array<{
    assetId: string;
    url: string;
    altText: string;
    order: number;
    isCover: boolean;
  }>;
  isFeatured: boolean;
}

function slugifyClient(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function ProductForm({
  initialProduct,
  categories,
  defaultCurrency = 'PKR',
  onSubmit,
  submitting,
  serverError,
  fieldErrors = {},
  submitLabel = 'Save Product',
  onDirtyChange
}: {
  initialProduct?: AdminProductDTO | null;
  categories: AdminCategoryDTO[];
  defaultCurrency?: string;
  onSubmit: (values: ProductFormValues) => Promise<void>;
  submitting: boolean;
  serverError?: string | null;
  fieldErrors?: Record<string, string>;
  submitLabel?: string;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const [title, setTitle] = useState(initialProduct?.title ?? '');
  const [slug, setSlug] = useState(initialProduct?.slug ?? '');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(Boolean(initialProduct));
  const [sku, setSku] = useState(initialProduct?.sku ?? '');
  const [categoryId, setCategoryId] = useState(
    initialProduct?.categoryId ?? categories.find((c) => c.isActive)?.id ?? categories[0]?.id ?? ''
  );
  const [brand, setBrand] = useState(initialProduct?.brand ?? '');
  const [description, setDescription] = useState(initialProduct?.description ?? '');
  const [specs, setSpecs] = useState<Array<{ key: string; value: string; searchable: boolean }>>(
    initialProduct?.specifications?.length ? initialProduct.specifications : []
  );
  const [priceMode, setPriceMode] = useState<PriceMode>(initialProduct?.priceMode ?? 'ON_REQUEST');
  const [priceMajor, setPriceMajor] = useState(minorToMajorInput(initialProduct?.priceAmountMinor));
  const [currency, setCurrency] = useState(initialProduct?.currency ?? defaultCurrency);
  const [availability, setAvailability] = useState<AvailabilityStatus>(
    initialProduct?.availability ?? 'AVAILABLE'
  );
  const [images, setImages] = useState<ProductFormValues['images']>(
    (initialProduct?.images ?? []).map((img, i) => ({
      assetId: img.assetId,
      url: img.url,
      altText: img.altText,
      order: i,
      isCover: img.isCover
    }))
  );
  const [isFeatured, setIsFeatured] = useState(Boolean(initialProduct?.isFeatured));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);

  const markDirty = () => {
    if (!dirty) {
      setDirty(true);
      onDirtyChange?.(true);
    }
  };

  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const combinedErrors = { ...fieldErrors, ...localErrors };

  const handleTitleChange = (val: string) => {
    markDirty();
    setTitle(val);
    if (!slugManuallyEdited) {
      setSlug(slugifyClient(val));
    }
  };

  const handleAddImage = (asset: AdminMediaAssetDTO) => {
    markDirty();
    setImages((prev) => {
      if (prev.length >= 10) return prev;
      if (prev.some((i) => i.assetId === asset.id)) return prev;
      return [
        ...prev,
        {
          assetId: asset.id,
          url: asset.url,
          altText: asset.defaultAltText || title || '',
          order: prev.length,
          isCover: prev.length === 0
        }
      ];
    });
  };

  const moveImage = (index: number, delta: -1 | 1) => {
    markDirty();
    setImages((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy.map((img, i) => ({ ...img, order: i }));
    });
  };

  const setCover = (index: number) => {
    markDirty();
    setImages((prev) => prev.map((img, i) => ({ ...img, isCover: i === index })));
  };

  const removeImage = (index: number) => {
    markDirty();
    setImages((prev) => {
      const next = prev.filter((_, i) => i !== index).map((img, i) => ({ ...img, order: i }));
      if (next.length > 0 && !next.some((i) => i.isCover)) next[0].isCover = true;
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (title.trim().length < 2) errs.title = 'Title must be at least 2 characters.';
    if (!categoryId) errs.categoryId = 'Select a category.';
    let priceMinor: number | null = null;
    if (priceMode === 'FIXED') {
      priceMinor = majorToMinor(priceMajor);
      if (priceMinor === null || priceMinor < 0) {
        errs.priceAmountMinor = 'Enter a valid non-negative price amount.';
      }
    }
    const cleanSpecs = specs
      .map((s) => ({ key: s.key.trim(), value: s.value.trim(), searchable: s.searchable }))
      .filter((s) => s.key && s.value);
    if (cleanSpecs.length > 30) {
      errs.specifications = 'Maximum 30 specification attributes allowed per product.';
    } else {
      const seenKeys = new Set<string>();
      for (const s of cleanSpecs) {
        const norm = s.key.toLowerCase();
        if (seenKeys.has(norm)) {
          errs.specifications = `Duplicate specification key: "${s.key}".`;
          break;
        }
        seenKeys.add(norm);
      }
    }

    if (Object.keys(errs).length > 0) {
      setLocalErrors(errs);
      return;
    }

    setLocalErrors({});
    await onSubmit({
      title: title.trim(),
      slug: slug.trim() || slugifyClient(title),
      sku: sku.trim(),
      categoryId,
      brand: brand.trim(),
      description: description.trim(),
      specifications: cleanSpecs,
      priceMode,
      priceAmountMinor: priceMode === 'FIXED' ? priceMinor : null,
      currency: currency.toUpperCase().trim() || defaultCurrency,
      availability,
      images: images.map((img, i) => ({ ...img, order: i })),
      isFeatured
    });
    setDirty(false);
    onDirtyChange?.(false);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {serverError && <Alert variant="error">{serverError}</Alert>}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Main Column */}
        <div className="space-y-5 xl:col-span-8">
          <section className="space-y-4 rounded-lg border border-line bg-surface p-5">
            <h2 className="border-b border-line-subtle pb-3 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              Product Information
            </h2>
            <Input
              label="Title"
              required
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              error={combinedErrors.title}
              placeholder="e.g. Synexus Core ERP"
            />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="URL Slug"
                value={slug}
                onChange={(e) => {
                  markDirty();
                  setSlugManuallyEdited(true);
                  setSlug(e.target.value);
                }}
                error={combinedErrors.slug}
                hint="Lowercase letters, numbers, and hyphens"
                className="font-mono text-xs"
              />
              <Input
                label="SKU (optional)"
                value={sku}
                onChange={(e) => {
                  markDirty();
                  setSku(e.target.value);
                }}
                error={combinedErrors.sku}
                placeholder="e.g. SYN-ERP-100"
                className="font-mono text-xs"
              />
            </div>
            <Input
              label="Brand (optional)"
              value={brand}
              onChange={(e) => {
                markDirty();
                setBrand(e.target.value);
              }}
              placeholder="e.g. Synexus Softwares"
            />
            <Textarea
              label="Description"
              rows={6}
              value={description}
              onChange={(e) => {
                markDirty();
                setDescription(e.target.value);
              }}
              error={combinedErrors.description}
              hint="Required before publishing."
              placeholder="Provide a clear overview of the product, capabilities, and deployment notes."
            />
          </section>

          {/* Images */}
          <section className="space-y-4 rounded-lg border border-line bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-3">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                  Image Gallery
                </h2>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  Up to 10 images (JPEG, PNG, WebP). Choose a cover image with alt text before publishing.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPickerOpen(true)}
                disabled={images.length >= 10}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                Add Image
              </Button>
            </div>

            {combinedErrors.images && <Alert variant="error">{combinedErrors.images}</Alert>}

            {images.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-line bg-inset py-10 text-center text-xs text-ink-muted">
                No images attached yet. Add at least one image with alt text to publish.
              </div>
            ) : (
              <div className="space-y-2.5">
                {images.map((img, idx) => (
                  <div
                    key={img.assetId}
                    className={`flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-center ${
                      img.isCover ? 'border-accent/40 bg-accent/8' : 'border-line-subtle bg-inset'
                    }`}
                  >
                    <img
                      src={img.url}
                      alt={img.altText || `Product image ${idx + 1}`}
                      className="h-14 w-20 shrink-0 rounded border border-line bg-canvas object-cover"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <input
                        type="text"
                        value={img.altText}
                        onChange={(e) => {
                          markDirty();
                          const val = e.target.value;
                          setImages((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, altText: val } : item))
                          );
                        }}
                        placeholder="Descriptive alt text (required for cover)"
                        aria-label={`Alt text for image ${idx + 1}`}
                        className="block w-full rounded-md border border-line bg-input px-2.5 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        {img.isCover ? (
                          <span className="inline-flex items-center gap-1 font-medium text-accent">
                            <Star className="h-3 w-3 fill-accent text-accent" />
                            Cover image
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setCover(idx)}
                            className="font-medium text-ink-secondary hover:text-accent cursor-pointer"
                          >
                            Set as cover
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveImage(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move image up"
                        className="rounded p-1.5 text-ink-secondary hover:bg-elevated hover:text-ink disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveImage(idx, 1)}
                        disabled={idx === images.length - 1}
                        aria-label="Move image down"
                        className="rounded p-1.5 text-ink-secondary hover:bg-elevated hover:text-ink disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        aria-label="Remove image"
                        className="rounded p-1.5 text-[#eba0a0] hover:bg-danger/15 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Specifications */}
          <section className="space-y-4 rounded-lg border border-line bg-surface p-5">
            <div className="flex items-center justify-between border-b border-line-subtle pb-3">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                  Specifications
                </h2>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  Key/value technical attributes (max 30, unique keys).
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={specs.length >= 30}
                onClick={() => {
                  markDirty();
                  setSpecs((prev) => [...prev, { key: '', value: '', searchable: true }]);
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Add Attribute
              </Button>
            </div>

            {combinedErrors.specifications && (
              <Alert variant="error">{combinedErrors.specifications}</Alert>
            )}

            {specs.length === 0 ? (
              <p className="text-xs text-ink-muted">No specifications added.</p>
            ) : (
              <div className="space-y-2">
                {specs.map((spec, idx) => (
                  <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-center">
                    <input
                      type="text"
                      placeholder="Attribute (e.g. Deployment)"
                      value={spec.key}
                      onChange={(e) => {
                        markDirty();
                        const val = e.target.value;
                        setSpecs((prev) => prev.map((s, i) => (i === idx ? { ...s, key: val } : s)));
                      }}
                      className="rounded-md border border-line bg-input px-3 py-1.5 text-xs text-ink placeholder:text-ink-muted sm:col-span-4 focus:border-accent focus:outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Value (e.g. Docker / Cloud)"
                      value={spec.value}
                      onChange={(e) => {
                        markDirty();
                        const val = e.target.value;
                        setSpecs((prev) => prev.map((s, i) => (i === idx ? { ...s, value: val } : s)));
                      }}
                      className="rounded-md border border-line bg-input px-3 py-1.5 text-xs text-ink placeholder:text-ink-muted sm:col-span-5 focus:border-accent focus:outline-none"
                    />
                    <label className="flex items-center gap-1.5 text-[11px] text-ink-secondary sm:col-span-2">
                      <input
                        type="checkbox"
                        checked={spec.searchable}
                        onChange={(e) => {
                          markDirty();
                          const checked = e.target.checked;
                          setSpecs((prev) =>
                            prev.map((s, i) => (i === idx ? { ...s, searchable: checked } : s))
                          );
                        }}
                      />
                      Searchable
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        markDirty();
                        setSpecs((prev) => prev.filter((_, i) => i !== idx));
                      }}
                      aria-label="Remove specification"
                      className="justify-self-end rounded p-1.5 text-ink-muted hover:bg-danger/15 hover:text-[#eba0a0] sm:col-span-1 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Sidebar Column */}
        <div className="space-y-5 xl:col-span-4">
          <section className="space-y-4 rounded-lg border border-line bg-surface p-5">
            <h2 className="border-b border-line-subtle pb-3 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              Organization
            </h2>
            <Select
              label="Category"
              required
              value={categoryId}
              onChange={(e) => {
                markDirty();
                setCategoryId(e.target.value);
              }}
              error={combinedErrors.categoryId}
            >
              <option value="">Select category...</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} {!cat.isActive ? '(Inactive)' : ''}
                </option>
              ))}
            </Select>

            <Select
              label="Availability Label"
              value={availability}
              onChange={(e) => {
                markDirty();
                setAvailability(e.target.value as AvailabilityStatus);
              }}
              hint="Informational status only (no stock deduction)."
            >
              <option value="AVAILABLE">Available</option>
              <option value="ON_REQUEST">On Request</option>
              <option value="UNAVAILABLE">Unavailable</option>
            </Select>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-line-subtle bg-inset p-3 text-xs">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => {
                  markDirty();
                  setIsFeatured(e.target.checked);
                }}
                className="mt-0.5 rounded border-line"
              />
              <div>
                <p className="font-medium text-ink">Featured product</p>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  Prioritize in the homepage featured showcase.
                </p>
              </div>
            </label>
          </section>

          <section className="space-y-4 rounded-lg border border-line bg-surface p-5">
            <h2 className="border-b border-line-subtle pb-3 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              Pricing Visibility
            </h2>
            <Select
              label="Price Mode"
              value={priceMode}
              onChange={(e) => {
                markDirty();
                setPriceMode(e.target.value as PriceMode);
              }}
              hint="Non-fixed modes clear stored price amounts so hidden prices are never exposed."
            >
              <option value="FIXED">Fixed (Publicly Visible)</option>
              <option value="ON_REQUEST">On Request</option>
              <option value="HIDDEN">Hidden</option>
            </Select>

            {priceMode === 'FIXED' && (
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <Input
                    label="Price Amount"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={priceMajor}
                    onChange={(e) => {
                      markDirty();
                      setPriceMajor(e.target.value);
                    }}
                    error={combinedErrors.priceAmountMinor}
                    placeholder="0.00"
                    className="font-mono"
                  />
                </div>
                <div>
                  <Select
                    label="Currency"
                    value={currency}
                    onChange={(e) => {
                      markDirty();
                      setCurrency(e.target.value);
                    }}
                  >
                    {['PKR', 'USD', 'EUR', 'GBP', 'AED', 'SAR', 'CAD', 'AUD'].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            )}
          </section>

          <div className="flex flex-col gap-2">
            <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">
              {submitLabel}
            </Button>
            {dirty && (
              <p className="text-center text-[11px] font-medium text-[#e8a872]">
                You have unsaved changes.
              </p>
            )}
          </div>
        </div>
      </div>

      <MediaPicker
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={handleAddImage}
        title="Add Product Image"
      />
    </form>
  );
}
