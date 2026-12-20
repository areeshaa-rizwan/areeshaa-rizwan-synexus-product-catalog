import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { UserPlus } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { UserStatusBadge } from '../../components/admin/StatusBadge';
import { Alert, Badge, Button, Input, Modal, Select, Skeleton } from '../../components/ui';
import { useToast } from '../../context/ToastContext';
import { ApiError, apiRequest } from '../../lib/api';
import type { UserDTO, UserRole } from '../../types/api';

export function UsersPage() {
  const { success, error: showError } = useToast();
  const [users, setUsers] = useState<UserDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('EDITOR');
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [lastInviteUrl, setLastInviteUrl] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ success: true; data: UserDTO[] }>('/admin/users');
      setUsers(res.data);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }, [showError]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleInvite = async (e: FormEvent) => {
    e.preventDefault();
    setInviteError(null);
    setInviting(true);
    try {
      const res = await apiRequest<{ success: true; data: { inviteUrl?: string } }>('/admin/users', {
        method: 'POST',
        body: { name: name.trim(), email: email.trim(), role }
      });
      setLastInviteUrl(res.data.inviteUrl ?? null);
      success('Staff invitation created.');
      setName('');
      setEmail('');
      setRole('EDITOR');
      if (!res.data.inviteUrl) setInviteOpen(false);
      await load();
    } catch (err) {
      setInviteError(err instanceof ApiError ? err.message : 'Failed to invite user.');
    } finally {
      setInviting(false);
    }
  };

  const updateUser = async (userId: string, patch: { role?: UserRole; status?: 'ACTIVE' | 'DISABLED' }) => {
    try {
      await apiRequest(`/admin/users/${userId}`, { method: 'PATCH', body: patch });
      success('User account updated.');
      await load();
    } catch (err) {
      showError(err instanceof ApiError ? err.message : 'Update failed.');
    }
  };

  return (
    <AdminLayout
      title="Staff Users"
      subtitle="Invite editors or owners, manage roles, and deactivate accounts"
      actions={
        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            setLastInviteUrl(null);
            setInviteError(null);
            setInviteOpen(true);
          }}
        >
          <UserPlus className="h-3.5 w-3.5" />
          Invite User
        </Button>
      }
    >
      {loading ? (
        <Skeleton className="h-56 w-full" />
      ) : (
        <div className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-line-subtle text-left text-sm">
              <thead className="bg-inset text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">MFA</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {users.map((u) => (
                  <tr key={u.id} className="transition-colors hover:bg-elevated/60">
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{u.name}</p>
                      <p className="font-mono text-xs text-ink-muted">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={u.role}
                        aria-label={`Role for ${u.email}`}
                        onChange={(e) => void updateUser(u.id, { role: e.target.value as UserRole })}
                        className="rounded-md border border-line bg-input px-2 py-1 font-mono text-xs text-ink focus:border-accent focus:outline-none"
                      >
                        <option value="EDITOR">EDITOR</option>
                        <option value="OWNER">OWNER</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={u.mfaEnabled ? 'emerald' : 'slate'}>
                        {u.mfaEnabled ? 'Enabled' : 'Off'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <UserStatusBadge status={u.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {u.status === 'ACTIVE' ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void updateUser(u.id, { status: 'DISABLED' })}
                        >
                          Deactivate
                        </Button>
                      ) : u.status === 'DISABLED' ? (
                        <Button
                          variant="accent"
                          size="sm"
                          onClick={() => void updateUser(u.id, { status: 'ACTIVE' })}
                        >
                          Reactivate
                        </Button>
                      ) : (
                        <span className="text-xs text-ink-muted">Pending invite</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={inviteOpen} onClose={() => setInviteOpen(false)} title="Invite Staff Member">
        <form onSubmit={handleInvite} className="space-y-4">
          {inviteError && <Alert variant="error">{inviteError}</Alert>}
          {lastInviteUrl && (
            <Alert variant="success" title="Single-use invitation link (expires in 72 hours)">
              <p className="mt-1 break-all font-mono text-[11px]">{lastInviteUrl}</p>
            </Alert>
          )}
          <Input label="Full Name" required value={name} onChange={(e) => setName(e.target.value)} />
          <Input
            label="Email Address"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Select label="Role" value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
            <option value="EDITOR">Editor (products, categories, media, inquiries)</option>
            <option value="OWNER">Owner (full administrative &amp; settings access)</option>
          </Select>
          <div className="flex justify-end gap-2 border-t border-line-subtle pt-4">
            <Button variant="outline" onClick={() => setInviteOpen(false)}>
              Close
            </Button>
            <Button type="submit" variant="primary" loading={inviting}>
              Send Invitation
            </Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}
