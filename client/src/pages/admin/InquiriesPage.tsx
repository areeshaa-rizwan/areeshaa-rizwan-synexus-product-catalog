import { useCallback, useEffect, useState } from 'react';
import { Inbox, Search, Trash2 } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { InquiryStatusBadge } from '../../components/admin/StatusBadge';
import { Alert, Button, ConfirmDialog, EmptyState, Modal, Pagination, Select, Skeleton, Textarea } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiRequest, buildQueryString } from '../../lib/api';
import type { InquiryDTO, InquiryStatus, PaginationMeta } from '../../types/api';

export function InquiriesPage() {
  const { user } = useAuth();
  const { success, error: showError } = useToast();

  const [inquiries, setInquiries] = useState<InquiryDTO[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [statusFilter, setStatusFilter] = useState('');
  const [q, setQ] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selected, setSelected] = useState<InquiryDTO | null>(null);
  const [nextStatus, setNextStatus] = useState<InquiryStatus>('NEW');
  const [noteBody, setNoteBody] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<InquiryDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = buildQueryString({
        status: statusFilter || undefined,
        q: q || undefined,
        page,
        limit: 20
      });
      const res = await apiRequest<{
        success: true;
        data: InquiryDTO[];
        pagination: PaginationMeta;
      }>(`/admin/inquiries${qs}`);
      setInquiries(res.data);
      setPagination(res.pagination);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load inquiries.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, q, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const openDetail = (inq: InquiryDTO) => {
    setSelected(inq);
    setNextStatus(inq.status);
    setNoteBody('');
  };

  const handleUpdate = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const res = await apiRequest<{ success: true; data: InquiryDTO }>(
        `/admin/inquiries/${selected.id}`,
        {
          method: 'PATCH',
          body: {
            status: nextStatus,
            ...(noteBody.trim() ? { internalNote: noteBody.trim() } : {})
          }
        }
      );
      setSelected(res.data);
      setNoteBody('');
      success('Inquiry updated.');
      await load();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to update inquiry.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiRequest(`/admin/inquiries/${deleteTarget.id}`, { method: 'DELETE' });
      success('Inquiry deleted.');
      setDeleteTarget(null);
      if (selected?.id === deleteTarget.id) setSelected(null);
      await load();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to delete inquiry.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AdminLayout title="Inquiries" subtitle="Customer product inquiries and internal follow-up notes">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
              placeholder="Search name, email, product..."
              className="w-full rounded-md border border-line bg-input py-1.5 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>
          <Button type="submit" variant="outline" size="sm">
            Search
          </Button>
        </form>

        <div className="flex flex-wrap gap-1 rounded-md border border-line-subtle bg-inset p-1">
          {[
            { value: '', label: 'All' },
            { value: 'NEW', label: 'New' },
            { value: 'IN_PROGRESS', label: 'In Progress' },
            { value: 'RESOLVED', label: 'Resolved' },
            { value: 'SPAM', label: 'Spam' }
          ].map((tab) => (
            <button
              key={tab.label}
              type="button"
              onClick={() => {
                setPage(1);
                setStatusFilter(tab.value);
              }}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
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
      ) : inquiries.length === 0 ? (
        <EmptyState
          icon={<Inbox className="h-5 w-5" />}
          title="No inquiries found"
          description="Submitted inquiries from the public contact and product pages will appear here."
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-line-subtle text-left text-sm">
              <thead className="bg-inset text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Sender</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Received</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {inquiries.map((inq) => (
                  <tr key={inq.id} className="transition-colors hover:bg-elevated/60">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => openDetail(inq)}
                        className="text-left font-medium text-ink transition-colors hover:text-accent cursor-pointer"
                      >
                        {inq.name}
                      </button>
                      <p className="text-xs text-ink-muted">{inq.email || inq.phone}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-secondary">
                      {inq.productTitleSnapshot || 'General inquiry'}
                    </td>
                    <td className="px-4 py-3">
                      <InquiryStatusBadge status={inq.status} />
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-muted tabular-nums">
                      {inq.createdAt ? new Date(inq.createdAt).toLocaleDateString() : ''}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => openDetail(inq)}>
                          View
                        </Button>
                        {user?.role === 'OWNER' && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(inq)}
                            className="rounded-md border border-danger/30 bg-danger/10 p-1.5 text-[#eba0a0] hover:bg-danger/20 cursor-pointer"
                            title="Delete inquiry"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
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
              <Pagination page={pagination.page} totalPages={pagination.totalPages} onPageChange={setPage} />
            </div>
          )}
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Inquiry from ${selected.name}` : 'Inquiry'}
        maxWidth="max-w-2xl"
      >
        {selected && (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-1 gap-3 rounded-md border border-line bg-inset p-4 sm:grid-cols-2">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-ink-muted">Email</p>
                <p className="mt-0.5 font-medium text-ink">{selected.email || '—'}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-ink-muted">Phone</p>
                <p className="mt-0.5 font-medium text-ink">{selected.phone || '—'}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-ink-muted">Product Reference</p>
                <p className="mt-0.5 font-medium text-ink">{selected.productTitleSnapshot || 'General inquiry'}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-ink-muted">Received</p>
                <p className="mt-0.5 font-mono text-xs text-ink-secondary">
                  {selected.createdAt ? new Date(selected.createdAt).toLocaleString() : '—'}
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Message</h3>
              <p className="mt-1.5 whitespace-pre-line rounded-md border border-line bg-canvas p-4 text-sm leading-relaxed text-ink">
                {selected.message}
              </p>
            </div>

            <div className="space-y-3 border-t border-line-subtle pt-4">
              <Select
                label="Status"
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as InquiryStatus)}
              >
                <option value="NEW">New</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="RESOLVED">Resolved</option>
                <option value="SPAM">Spam</option>
              </Select>
              <Textarea
                label="Add Internal Note (private — never visible publicly)"
                rows={3}
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="Log follow-up details, quotation notes, or call summaries..."
              />
              <div className="flex justify-end">
                <Button variant="primary" size="sm" loading={saving} onClick={() => void handleUpdate()}>
                  Save Update
                </Button>
              </div>
            </div>

            {selected.internalNotes.length > 0 && (
              <div className="border-t border-line-subtle pt-4">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Internal Notes ({selected.internalNotes.length})
                </h3>
                <ul className="mt-2.5 space-y-2">
                  {selected.internalNotes.map((note) => (
                    <li key={note.id} className="rounded-md border border-line-subtle bg-inset p-3 text-xs">
                      <p className="whitespace-pre-line text-ink">{note.body}</p>
                      <p className="mt-1.5 font-mono text-[10px] text-ink-muted">
                        {note.authorName} &middot;{' '}
                        {note.createdAt ? new Date(note.createdAt).toLocaleString() : ''}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
        loading={deleting}
        destructive
        title="Delete inquiry?"
        description="This permanently removes the inquiry and its internal notes from the database."
        confirmLabel="Delete"
      />
    </AdminLayout>
  );
}
