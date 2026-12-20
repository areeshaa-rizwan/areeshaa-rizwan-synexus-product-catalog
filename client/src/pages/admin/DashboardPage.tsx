import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  FolderTree,
  Inbox,
  Package,
  Plus,
  Activity
} from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { Alert, Badge, EmptyState, Skeleton } from '../../components/ui';
import { apiRequest } from '../../lib/api';
import type { DashboardDTO } from '../../types/api';

function eventTone(action: string): 'emerald' | 'amber' | 'rose' | 'slate' {
  if (/PUBLISHED|CREATED|ENABLED|SUCCESS|ACCEPTED|UPLOADED/i.test(action)) return 'emerald';
  if (/FAILED|PURGED|DELETED|DISABLED|REJECTED/i.test(action)) return 'rose';
  if (/UNPUBLISHED|ARCHIVED|UPDATED|RESET|INVITED/i.test(action)) return 'amber';
  return 'slate';
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const res = await apiRequest<{ success: true; data: DashboardDTO }>('/admin/dashboard');
        if (!cancelled) setData(res.data);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const total = data?.stats.totalProducts ?? 0;
  const published = data?.stats.publishedProducts ?? 0;
  const drafts = data?.stats.draftProducts ?? 0;
  const archived = data?.stats.archivedProducts ?? 0;

  const pubPct = total > 0 ? Math.round((published / total) * 100) : 0;
  const draftPct = total > 0 ? Math.round((drafts / total) * 100) : 0;
  const archPct = total > 0 ? Math.max(0, 100 - pubPct - draftPct) : 0;

  return (
    <AdminLayout
      title="Dashboard"
      subtitle="Live catalog metrics and operational activity"
      actions={
        <Link
          to="/admin/products/new"
          className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3.5 py-2 text-xs font-semibold text-[#0b0f0e] transition-colors hover:bg-accent-hover"
        >
          <Plus className="h-3.5 w-3.5" />
          New Product
        </Link>
      }
    >
      {error && (
        <Alert variant="error" className="mb-6">
          {error}
        </Alert>
      )}

      {data && !data.integrations.cloudinaryConfigured && (
        <Alert variant="warning" title="Cloudinary credentials not configured" className="mb-6">
          Live image uploads require <code className="font-mono text-xs">CLOUDINARY_CLOUD_NAME</code>,{' '}
          <code className="font-mono text-xs">CLOUDINARY_API_KEY</code>, and{' '}
          <code className="font-mono text-xs">CLOUDINARY_API_SECRET</code> in{' '}
          <code className="font-mono text-xs">server/.env</code>.
        </Alert>
      )}

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Skeleton className="h-48 w-full lg:col-span-8" />
            <Skeleton className="h-48 w-full lg:col-span-4" />
          </div>
          <Skeleton className="h-72 w-full" />
        </div>
      ) : data ? (
        <div className="space-y-6">
          {/* Asymmetric Executive Overview Grid */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Primary Catalog Inventory Overview */}
            <section className="flex flex-col justify-between rounded-lg border border-line bg-surface p-5 lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-ink-muted">
                    <Package className="h-3.5 w-3.5 text-accent" />
                    Catalog Inventory
                  </div>
                  <div className="mt-2 flex items-baseline gap-3">
                    <span className="text-4xl font-semibold tracking-tight text-ink tabular-nums">
                      {total}
                    </span>
                    <span className="text-sm text-ink-secondary">
                      total {total === 1 ? 'product' : 'products'}
                    </span>
                  </div>
                </div>
                <Link
                  to="/admin/products"
                  className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:text-mint"
                >
                  Manage products
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {/* Distribution Bar */}
              <div className="mt-6">
                <div className="flex h-2 w-full overflow-hidden rounded-sm bg-inset">
                  {total > 0 ? (
                    <>
                      <div
                        className="bg-accent transition-all duration-300"
                        style={{ width: `${pubPct}%` }}
                        title={`Published: ${published}`}
                      />
                      <div
                        className="bg-warning transition-all duration-300"
                        style={{ width: `${draftPct}%` }}
                        title={`Drafts: ${drafts}`}
                      />
                      <div
                        className="bg-[#3a4743] transition-all duration-300"
                        style={{ width: `${archPct}%` }}
                        title={`Archived: ${archived}`}
                      />
                    </>
                  ) : (
                    <div className="w-full bg-line-subtle" />
                  )}
                </div>

                {/* Segmented Breakdown Row */}
                <div className="mt-4 grid grid-cols-3 divide-x divide-line-subtle border-t border-line-subtle pt-4">
                  <Link to="/admin/products?status=PUBLISHED" className="group pr-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary group-hover:text-ink">
                      <span className="h-2 w-2 rounded-xs bg-accent" />
                      Published
                    </div>
                    <p className="mt-1 font-mono text-xl font-semibold text-ink tabular-nums">
                      {published}
                      <span className="ml-1.5 text-[11px] font-normal text-ink-muted">
                        {pubPct}%
                      </span>
                    </p>
                  </Link>

                  <Link to="/admin/products?status=DRAFT" className="group px-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary group-hover:text-ink">
                      <span className="h-2 w-2 rounded-xs bg-warning" />
                      Drafts
                    </div>
                    <p className="mt-1 font-mono text-xl font-semibold text-[#e8a872] tabular-nums">
                      {drafts}
                      <span className="ml-1.5 text-[11px] font-normal text-ink-muted">
                        {draftPct}%
                      </span>
                    </p>
                  </Link>

                  <Link to="/admin/products?status=ARCHIVED" className="group pl-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-secondary group-hover:text-ink">
                      <span className="h-2 w-2 rounded-xs bg-[#3a4743]" />
                      Archived
                    </div>
                    <p className="mt-1 font-mono text-xl font-semibold text-ink-secondary tabular-nums">
                      {archived}
                      <span className="ml-1.5 text-[11px] font-normal text-ink-muted">
                        {archPct}%
                      </span>
                    </p>
                  </Link>
                </div>
              </div>
            </section>

            {/* Right Stack: Categories, Inquiries & System Integrations */}
            <div className="flex flex-col gap-4 lg:col-span-4">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-1 lg:flex-1">
                <Link
                  to="/admin/inquiries?status=NEW"
                  className="group flex items-center justify-between rounded-lg border border-line bg-surface px-4 py-3.5 transition-colors hover:border-line-strong hover:bg-elevated"
                >
                  <div>
                    <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                      <Inbox className="h-3.5 w-3.5 text-accent" />
                      New Inquiries
                    </p>
                    <p className="mt-1 font-mono text-2xl font-semibold text-ink tabular-nums">
                      {data.stats.newInquiries}
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      {data.stats.totalInquiries} active total
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
                </Link>

                <Link
                  to="/admin/categories"
                  className="group flex items-center justify-between rounded-lg border border-line bg-surface px-4 py-3.5 transition-colors hover:border-line-strong hover:bg-elevated"
                >
                  <div>
                    <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                      <FolderTree className="h-3.5 w-3.5 text-ink-secondary" />
                      Categories
                    </p>
                    <p className="mt-1 font-mono text-2xl font-semibold text-ink tabular-nums">
                      {data.stats.totalCategories}
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      Flat catalog taxonomy
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent" />
                </Link>
              </div>
            </div>
          </div>

          {/* Compact System Status Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line-subtle bg-inset px-4 py-2.5 text-xs">
            <span className="font-medium uppercase tracking-wider text-ink-muted text-[10px]">
              Service Status
            </span>
            <div className="flex flex-wrap items-center gap-5">
              <span className="inline-flex items-center gap-2 text-ink-secondary">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                Database Connected
              </span>
              <span className="inline-flex items-center gap-2 text-ink-secondary">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    data.integrations.cloudinaryConfigured ? 'bg-accent' : 'bg-warning'
                  }`}
                />
                Cloudinary {data.integrations.cloudinaryConfigured ? 'Configured' : 'Missing Keys'}
              </span>
              <span className="inline-flex items-center gap-2 text-ink-secondary">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    data.integrations.smtpConfigured ? 'bg-accent' : 'bg-[#4f5d59]'
                  }`}
                />
                SMTP {data.integrations.smtpConfigured ? 'Active' : 'Optional / Off'}
              </span>
              <span className="inline-flex items-center gap-2 text-ink-secondary">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    data.integrations.captchaConfigured ? 'bg-accent' : 'bg-[#4f5d59]'
                  }`}
                />
                CAPTCHA {data.integrations.captchaConfigured ? 'Enabled' : 'Optional / Off'}
              </span>
            </div>
          </div>

          {/* Recent Activity Structured Table */}
          <section className="overflow-hidden rounded-lg border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line-subtle bg-inset px-5 py-3.5">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-accent" />
                <h2 className="text-sm font-semibold text-ink">Recent Activity</h2>
              </div>
              <span className="font-mono text-[11px] text-ink-muted">Latest 10 events</span>
            </div>

            {data.recentActivity.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Activity className="h-5 w-5" />}
                  title="No activity recorded yet"
                  description="Actions such as creating products, updating categories, and managing inquiries will appear here."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-line-subtle text-left text-xs">
                  <thead className="bg-canvas/50 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                    <tr>
                      <th className="px-5 py-2.5">Description</th>
                      <th className="px-4 py-2.5">Event</th>
                      <th className="px-4 py-2.5">User</th>
                      <th className="px-5 py-2.5 text-right">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-subtle">
                    {data.recentActivity.map((entry) => (
                      <tr key={entry.id} className="transition-colors hover:bg-elevated/60">
                        <td className="px-5 py-3 text-[13px] text-ink">{entry.summary}</td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Badge tone={eventTone(entry.action)} className="font-mono text-[10px]">
                            {entry.action}
                          </Badge>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-ink-secondary">
                          {entry.actorEmail}
                          <span className="ml-1.5 text-[10px] text-ink-muted">
                            {entry.actorRole}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right font-mono text-[11px] text-ink-muted tabular-nums">
                          {entry.createdAt ? new Date(entry.createdAt).toLocaleString() : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : null}
    </AdminLayout>
  );
}
