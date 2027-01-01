import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useBlocker } from 'react-router-dom';
import { ImagePlus, Save } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { MediaPicker } from '../../components/admin/MediaPicker';
import { Alert, Button, ConfirmDialog, Input, Select, Skeleton, Textarea } from '../../components/ui';
import { useSite } from '../../context/SiteContext';
import { useToast } from '../../context/ToastContext';
import { ApiError, apiRequest } from '../../lib/api';
import type { AdminMediaAssetDTO, AdminProductDTO, AdminSettingsDTO } from '../../types/api';

function serializeSettings(s: AdminSettingsDTO): string {
  return JSON.stringify({
    businessName: s.businessName,
    tagline: s.tagline,
    logoAssetId: s.logoAssetId,
    companyDescription: s.companyDescription,
    address: s.address,
    phone: s.phone,
    publicEmail: s.publicEmail,
    whatsappNumber: s.whatsappNumber,
    businessHours: s.businessHours,
    socialLinks: s.socialLinks,
    homepageHeadline: s.homepageHeadline,
    homepageSubheadline: s.homepageSubheadline,
    homepageBannerAssetId: s.homepageBannerAssetId,
    featuredProductIds: s.featuredProductIds ?? [],
    aboutTitle: s.aboutTitle,
    aboutContent: s.aboutContent,
    contactIntro: s.contactIntro,
    defaultCurrency: s.defaultCurrency,
    seoDefaultTitle: s.seoDefaultTitle,
    seoTitleTemplate: s.seoTitleTemplate,
    seoDefaultDescription: s.seoDefaultDescription,
    seoSiteUrl: s.seoSiteUrl,
    seoOgImageAssetId: s.seoOgImageAssetId,
    captchaEnabled: s.captchaEnabled,
    captchaEscalationThreshold: Number(s.captchaEscalationThreshold) || 3
  });
}

export function SettingsPage() {
  const { refresh: refreshPublicSite } = useSite();
  const { success } = useToast();

  const [form, setForm] = useState<AdminSettingsDTO | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useState<string>('');
  const [publishedProducts, setPublishedProducts] = useState<AdminProductDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickerField, setPickerField] = useState<'logo' | 'banner' | 'og' | null>(null);

  useEffect(() => {
    Promise.all([
      apiRequest<{ success: true; data: AdminSettingsDTO }>('/admin/settings'),
      apiRequest<{ success: true; data: AdminProductDTO[] }>('/admin/products?status=PUBLISHED&limit=100').catch(
        () => ({ success: true as const, data: [] as AdminProductDTO[] })
      )
    ])
      .then(([settingsRes, productsRes]) => {
        setForm(settingsRes.data);
        setSavedSnapshot(serializeSettings(settingsRes.data));
        setPublishedProducts(productsRes.data);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load settings.'))
      .finally(() => setLoading(false));
  }, []);

  const isDirty = useMemo(() => {
    if (!form || !savedSnapshot) return false;
    return serializeSettings(form) !== savedSnapshot;
  }, [form, savedSnapshot]);

  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      isDirty &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search)
  );

  const toggleFeaturedProduct = (productId: string) => {
    if (!form) return;
    const current = form.featuredProductIds ?? [];
    if (current.includes(productId)) {
      setForm({ ...form, featuredProductIds: current.filter((id) => id !== productId) });
    } else if (current.length < 12) {
      setForm({ ...form, featuredProductIds: [...current, productId] });
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setError(null);
    try {
      const res = await apiRequest<{ success: true; data: AdminSettingsDTO }>('/admin/settings', {
        method: 'PATCH',
        body: {
          businessName: form.businessName,
          tagline: form.tagline,
          logoAssetId: form.logoAssetId,
          companyDescription: form.companyDescription,
          address: form.address,
          phone: form.phone,
          publicEmail: form.publicEmail,
          whatsappNumber: form.whatsappNumber,
          businessHours: form.businessHours,
          socialLinks: form.socialLinks,
          homepageHeadline: form.homepageHeadline,
          homepageSubheadline: form.homepageSubheadline,
          homepageBannerAssetId: form.homepageBannerAssetId,
          featuredProductIds: form.featuredProductIds ?? [],
          aboutTitle: form.aboutTitle,
          aboutContent: form.aboutContent,
          contactIntro: form.contactIntro,
          defaultCurrency: form.defaultCurrency,
          seoDefaultTitle: form.seoDefaultTitle,
          seoTitleTemplate: form.seoTitleTemplate,
          seoDefaultDescription: form.seoDefaultDescription,
          seoSiteUrl: form.seoSiteUrl,
          seoOgImageAssetId: form.seoOgImageAssetId,
          captchaEnabled: form.captchaEnabled,
          captchaEscalationThreshold: Number(form.captchaEscalationThreshold) || 3
        }
      });
      setForm(res.data);
      setSavedSnapshot(serializeSettings(res.data));
      await refreshPublicSite();
      success('Business settings saved and updated on the public website.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleMediaSelect = (asset: AdminMediaAssetDTO) => {
    if (!form || !pickerField) return;
    const dto = {
      id: asset.id,
      url: asset.url,
      format: asset.format,
      width: asset.width,
      height: asset.height,
      altText: asset.defaultAltText
    };
    if (pickerField === 'logo') setForm({ ...form, logoAssetId: asset.id, logo: dto });
    else if (pickerField === 'banner')
      setForm({ ...form, homepageBannerAssetId: asset.id, homepageBanner: dto });
    else if (pickerField === 'og')
      setForm({ ...form, seoOgImageAssetId: asset.id, seoOgImage: dto });
    setPickerField(null);
  };

  return (
    <AdminLayout
      title="Business Settings"
      subtitle="Changes immediately reflect across the public catalog"
    >
      {loading || !form ? (
        <Skeleton className="h-96 w-full" />
      ) : (
        <form onSubmit={handleSave} className="max-w-4xl space-y-5">
          {error && <Alert variant="error">{error}</Alert>}

          <section className="space-y-4 rounded-lg border border-line bg-surface p-5">
            <h2 className="border-b border-line-subtle pb-3 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              Brand Identity
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Business Name"
                required
                value={form.businessName}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              />
              <Select
                label="Default Currency"
                value={form.defaultCurrency}
                onChange={(e) => setForm({ ...form, defaultCurrency: e.target.value })}
              >
                {['PKR', 'USD', 'EUR', 'GBP', 'AED', 'SAR', 'CAD', 'AUD'].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            <Input
              label="Tagline"
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
            />
            <Textarea
              label="Company Description"
              rows={3}
              value={form.companyDescription}
              onChange={(e) => setForm({ ...form, companyDescription: e.target.value })}
            />
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <div>
                <p className="mb-1.5 text-xs font-medium text-ink-secondary">Logo</p>
                <div className="flex items-center gap-2">
                  {form.logo?.url && (
                    <img
                      src={form.logo.url}
                      alt="Logo"
                      className="h-10 w-auto rounded border border-line bg-canvas p-1"
                    />
                  )}
                  <Button variant="outline" size="sm" onClick={() => setPickerField('logo')}>
                    <ImagePlus className="h-3.5 w-3.5" />
                    {form.logo ? 'Replace Logo' : 'Select Logo'}
                  </Button>
                  {form.logo && (
                    <Button variant="ghost" size="sm" onClick={() => setForm({ ...form, logoAssetId: null, logo: null })}>
                      Clear
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </section>

          <section className="space-y-4 rounded-lg border border-line bg-surface p-5">
            <h2 className="border-b border-line-subtle pb-3 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              Homepage Hero
            </h2>
            <Input
              label="Headline"
              required
              value={form.homepageHeadline}
              onChange={(e) => setForm({ ...form, homepageHeadline: e.target.value })}
            />
            <Textarea
              label="Subheadline"
              rows={3}
              value={form.homepageSubheadline}
              onChange={(e) => setForm({ ...form, homepageSubheadline: e.target.value })}
            />
            <div>
              <p className="mb-1.5 text-xs font-medium text-ink-secondary">Hero Banner Image</p>
              <div className="flex items-center gap-3">
                {form.homepageBanner?.url && (
                  <img
                    src={form.homepageBanner.url}
                    alt="Hero banner"
                    className="h-14 w-20 rounded border border-line bg-canvas object-cover"
                  />
                )}
                <Button variant="outline" size="sm" onClick={() => setPickerField('banner')}>
                  <ImagePlus className="h-3.5 w-3.5" />
                  {form.homepageBanner ? 'Change Banner' : 'Select Banner'}
                </Button>
                {form.homepageBanner && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setForm({ ...form, homepageBannerAssetId: null, homepageBanner: null })}
                  >
                    Clear
                  </Button>
                )}
              </div>
            </div>
          </section>

          <section className="space-y-4 rounded-lg border border-line bg-surface p-5">
            <h2 className="border-b border-line-subtle pb-3 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              Contact &amp; WhatsApp Details
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Public Email"
                type="email"
                value={form.publicEmail}
                onChange={(e) => setForm({ ...form, publicEmail: e.target.value })}
              />
              <Input
                label="Phone Number"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
              <Input
                label="WhatsApp Number (international format)"
                placeholder="+923001234567"
                value={form.whatsappNumber}
                onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                hint="Leave blank to hide WhatsApp buttons."
              />
              <Input
                label="Business Hours"
                placeholder="Mon – Fri, 9:00 AM – 6:00 PM PKT"
                value={form.businessHours}
                onChange={(e) => setForm({ ...form, businessHours: e.target.value })}
              />
            </div>
            <Input
              label="Office Address"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
            <Textarea
              label="Contact Page Intro"
              rows={2}
              value={form.contactIntro}
              onChange={(e) => setForm({ ...form, contactIntro: e.target.value })}
            />
          </section>

          <section className="space-y-4 rounded-lg border border-line bg-surface p-5">
            <h2 className="border-b border-line-subtle pb-3 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              Social Media Links
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {(['linkedin', 'github', 'x', 'facebook', 'instagram', 'youtube'] as const).map((key) => (
                <Input
                  key={key}
                  label={key.charAt(0).toUpperCase() + key.slice(1)}
                  type="url"
                  placeholder="https://..."
                  value={form.socialLinks?.[key] ?? ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      socialLinks: { ...form.socialLinks, [key]: e.target.value }
                    })
                  }
                />
              ))}
            </div>
          </section>

          <section className="space-y-4 rounded-lg border border-line bg-surface p-5">
            <h2 className="border-b border-line-subtle pb-3 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              About Page Content
            </h2>
            <Input
              label="Page Title"
              value={form.aboutTitle}
              onChange={(e) => setForm({ ...form, aboutTitle: e.target.value })}
            />
            <Textarea
              label="Content"
              rows={6}
              value={form.aboutContent}
              onChange={(e) => setForm({ ...form, aboutContent: e.target.value })}
              hint="Separate paragraphs with a blank line."
            />
          </section>

          <section className="space-y-4 rounded-lg border border-line bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                Featured Products
              </h2>
              <div className="flex items-center gap-3 text-xs text-ink-muted">
                <span>{(form.featuredProductIds ?? []).length} / 12 selected</span>
                {(form.featuredProductIds ?? []).length > 0 && (
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, featuredProductIds: [] })}
                    className="text-accent hover:underline cursor-pointer"
                  >
                    Clear selection
                  </button>
                )}
              </div>
            </div>
            <p className="text-xs text-ink-muted">
              Choose published products to highlight on the homepage. If none are selected, recently published products appear automatically.
            </p>
            {publishedProducts.length === 0 ? (
              <p className="rounded-md border border-dashed border-line bg-inset px-4 py-3 text-xs text-ink-muted">
                No published products available yet.
              </p>
            ) : (
              <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {publishedProducts.map((product) => {
                  const selected = (form.featuredProductIds ?? []).includes(product.id);
                  const disabled = !selected && (form.featuredProductIds ?? []).length >= 12;
                  return (
                    <label
                      key={product.id}
                      className={`flex items-center gap-3 rounded-md border px-3 py-2 text-xs transition-colors ${
                        selected
                          ? 'border-accent/45 bg-accent/10 text-ink'
                          : 'border-line bg-inset text-ink-secondary hover:border-line-strong'
                      } ${disabled ? 'cursor-not-allowed opacity-45' : 'cursor-pointer'}`}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        disabled={disabled}
                        onChange={() => toggleFeaturedProduct(product.id)}
                      />
                      <span className="min-w-0 flex-1 truncate font-medium">{product.title}</span>
                      {product.sku && (
                        <span className="shrink-0 font-mono text-[10px] text-ink-muted">{product.sku}</span>
                      )}
                    </label>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-4 rounded-lg border border-line bg-surface p-5">
            <h2 className="border-b border-line-subtle pb-3 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              SEO Defaults
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Default Title"
                value={form.seoDefaultTitle}
                onChange={(e) => setForm({ ...form, seoDefaultTitle: e.target.value })}
              />
              <Input
                label="Title Template"
                value={form.seoTitleTemplate}
                onChange={(e) => setForm({ ...form, seoTitleTemplate: e.target.value })}
                hint="Use %s for page title."
              />
            </div>
            <Textarea
              label="Default Meta Description"
              rows={2}
              value={form.seoDefaultDescription}
              onChange={(e) => setForm({ ...form, seoDefaultDescription: e.target.value })}
            />
            <Input
              label="Canonical Site URL"
              placeholder="https://catalog.example.com"
              value={form.seoSiteUrl}
              onChange={(e) => setForm({ ...form, seoSiteUrl: e.target.value })}
            />
            <div>
              <p className="mb-1.5 text-xs font-medium text-ink-secondary">Default Open Graph Image</p>
              <div className="flex items-center gap-3">
                {form.seoOgImage?.url && (
                  <img
                    src={form.seoOgImage.url}
                    alt="Default Open Graph"
                    className="h-14 w-24 rounded border border-line bg-canvas object-cover"
                  />
                )}
                <Button variant="outline" size="sm" onClick={() => setPickerField('og')}>
                  <ImagePlus className="h-3.5 w-3.5" />
                  {form.seoOgImage ? 'Change OG Image' : 'Select OG Image'}
                </Button>
                {form.seoOgImage && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setForm({ ...form, seoOgImageAssetId: null, seoOgImage: null })}
                  >
                    Clear
                  </Button>
                )}
              </div>
              <p className="mt-1.5 text-[11px] text-ink-muted">
                Used as the preview image when catalog links are shared on social platforms.
              </p>
            </div>
          </section>

          <section className="space-y-4 rounded-lg border border-line bg-surface p-5">
            <h2 className="border-b border-line-subtle pb-3 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              Inquiry Protection (CAPTCHA Escalation)
            </h2>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <label className="flex items-start gap-3 text-xs text-ink-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(form.captchaEnabled)}
                  onChange={(e) => setForm({ ...form, captchaEnabled: e.target.checked })}
                  className="mt-0.5"
                />
                <span>
                  <span className="block font-medium text-ink">Enable CAPTCHA escalation</span>
                  <span className="text-[11px] text-ink-muted">
                    Requires <code className="font-mono">CAPTCHA_PROVIDER=turnstile</code> and{' '}
                    <code className="font-mono">CAPTCHA_SECRET_KEY</code> configured on the server to verify challenges.
                  </span>
                </span>
              </label>
              <div className="w-full sm:w-48">
                <Input
                  label="Escalation Threshold"
                  type="number"
                  min={1}
                  max={100}
                  value={String(form.captchaEscalationThreshold ?? 3)}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      captchaEscalationThreshold: Math.max(1, Math.min(100, Number.parseInt(e.target.value, 10) || 1))
                    })
                  }
                  hint="Requests before CAPTCHA challenge (1–100)."
                />
              </div>
            </div>
          </section>

          <div className="flex items-center justify-end gap-4">
            {isDirty && (
              <span className="text-xs font-medium text-[#e8a872]">Unsaved changes</span>
            )}
            <Button type="submit" variant="primary" size="lg" loading={saving}>
              <Save className="h-4 w-4" />
              Save Settings
            </Button>
          </div>
        </form>
      )}

      <MediaPicker
        open={Boolean(pickerField)}
        onClose={() => setPickerField(null)}
        onSelect={handleMediaSelect}
      />

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
        destructive
        title="Leave without saving?"
        description="You have unsaved business settings changes. If you leave this page now, those changes will be lost."
        confirmLabel="Leave Without Saving"
      />
    </AdminLayout>
  );
}
