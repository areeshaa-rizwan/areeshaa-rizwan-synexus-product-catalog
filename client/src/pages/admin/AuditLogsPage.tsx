import { useCallback, useEffect, useState } from 'react';
import { ScrollText, Search } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { Alert, Badge, Button, EmptyState, Pagination, Skeleton } from '../../components/ui';
import { apiRequest, buildQueryString } from '../../lib/api';
import type { AuditLogDTO, PaginationMeta } from '../../types/api';

function actionTone(action: string): 'emerald' | 'amber' | 'rose' | 'slate' {
  if (/PUBLISHED|CREATED|ENABLED|SUCCESS|ACCEPTED|UPLOADED/i.test(action)) return 'emerald';
  if (/FAILED|PURGED|DELETED|DISABLED|REJECTED/i.test(action)) return 'rose';
  if (/UNPUBLISHED|ARCHIVED|UPDATED|RESET|INVITED/i.test(action)) return 'amber';
  return 'slate';
}

export function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogDTO[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, limit: 30, total: 0, totalPages: 1 });
  const [q, setQ] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [actor, setActor] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [resourceType, setResourceType] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = buildQueryString({
        q: q || undefined,
        actor: actor || undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
        resourceType: resourceType || undefined,
        page,
        limit: 30
      });
      const res = await apiRequest<{
        success: true;
        data: AuditLogDTO[];
        pagination: PaginationMeta;
      }>(`/admin/audit${qs}`);
      setLogs(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [q, actor, fromDate, toDate, resourceType, page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AdminLayout title="Audit Logs" subtitle="Immutable trail of sensitive administrative and security events">
      <div className="mb-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setQ(searchInput.trim());
          }}
          className="flex w-full max-w-md gap-2"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search action, actor, or summary..."
              className="w-full rounded-md border border-line bg-input py-1.5 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>
          <Button type="submit" variant="outline" size="sm">
            Filter
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            placeholder="Actor email..."
            aria-label="Filter by actor email"
            value={actor}
            onChange={(e) => {
              setPage(1);
              setActor(e.target.value);
            }}
            className="w-40 rounded-md border border-line bg-input px-2.5 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
          <input
            type="date"
            aria-label="From date"
            value={fromDate}
            onChange={(e) => {
              setPage(1);
              setFromDate(e.target.value);
            }}
            className="rounded-md border border-line bg-input px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
          />
          <input
            type="date"
            aria-label="To date"
            value={toDate}
            onChange={(e) => {
              setPage(1);
              setToDate(e.target.value);
            }}
            className="rounded-md border border-line bg-input px-2.5 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
          />
          <select
            value={resourceType}
            aria-label="Filter by resource type"
            onChange={(e) => {
              setPage(1);
              setResourceType(e.target.value);
            }}
            className="rounded-md border border-line bg-input px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
          >
            <option value="">All resources</option>
            {['AUTH', 'PRODUCT', 'CATEGORY', 'MEDIA', 'INQUIRY', 'SETTINGS', 'USER', 'CATALOG'].map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <Alert variant="error" className="mb-5">
          {error}
        </Alert>
      )}

      {loading ? (
        <Skeleton className="h-72 w-full" />
      ) : logs.length === 0 && !error ? (
        <EmptyState
          icon={<ScrollText className="h-5 w-5" />}
          title="No audit records found"
          description="Try broadening your search criteria."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-line-subtle text-left text-xs">
              <thead className="bg-inset text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {logs.map((log) => (
                  <tr key={log.id} className="transition-colors hover:bg-elevated/60">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-ink-muted tabular-nums">
                      {log.createdAt ? new Date(log.createdAt).toLocaleString() : '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge tone={actionTone(log.action)} className="font-mono text-[10px]">
                        {log.action}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-ink-secondary">
                      {log.actorEmail}{' '}
                      <span className="text-[10px] text-ink-muted">({log.actorRole})</span>
                    </td>
                    <td className="px-4 py-3 text-ink">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pagination.totalPages > 1 && (
            <div className="border-t border-line-subtle bg-inset px-4 py-3">
              <Pagination page={pagination.page} totalPages={pagination.totalPages} onPageChange={setPage} />
            </div>
          )}
        </div>
      )}
    </AdminLayout>
  );
}
