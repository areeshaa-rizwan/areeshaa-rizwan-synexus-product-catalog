import { useState, type FormEvent } from 'react';
import { ShieldCheck } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { Alert, Badge, Button, Input } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ApiError, apiRequest } from '../../lib/api';

export function AccountSecurityPage() {
  const { user, refresh, mfaRequiredForOwner } = useAuth();
  const { success } = useToast();

  // Password change
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);

  // MFA setup
  const [mfaSecret, setMfaSecret] = useState<string | null>(null);
  const [otpauthUri, setOtpauthUri] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [disablePwd, setDisablePwd] = useState('');
  const [mfaLoading, setMfaLoading] = useState(false);
  const [mfaError, setMfaError] = useState<string | null>(null);

  const handlePasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    if (newPassword !== confirmPassword) {
      setPwdError('New passwords do not match.');
      return;
    }
    setPwdSaving(true);
    try {
      await apiRequest('/auth/change-password', {
        method: 'POST',
        body: { currentPassword, newPassword }
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      success('Password updated and other sessions revoked.');
    } catch (err) {
      setPwdError(err instanceof ApiError ? err.message : 'Unable to change password.');
    } finally {
      setPwdSaving(false);
    }
  };

  const startMfaSetup = async () => {
    setMfaError(null);
    setMfaLoading(true);
    try {
      const res = await apiRequest<{ success: true; data: { secret: string; otpauthUri: string } }>(
        '/auth/mfa/setup',
        { method: 'POST' }
      );
      setMfaSecret(res.data.secret);
      setOtpauthUri(res.data.otpauthUri);
    } catch (err) {
      setMfaError(err instanceof Error ? err.message : 'Could not start MFA setup.');
    } finally {
      setMfaLoading(false);
    }
  };

  const enableMfa = async (e: FormEvent) => {
    e.preventDefault();
    setMfaError(null);
    setMfaLoading(true);
    try {
      await apiRequest('/auth/mfa/enable', {
        method: 'POST',
        body: { code: mfaCode.trim() }
      });
      setMfaSecret(null);
      setOtpauthUri(null);
      setMfaCode('');
      await refresh();
      success('Multi-factor authentication enabled.');
    } catch (err) {
      setMfaError(err instanceof ApiError ? err.message : 'Invalid verification code.');
    } finally {
      setMfaLoading(false);
    }
  };

  const disableMfa = async (e: FormEvent) => {
    e.preventDefault();
    setMfaError(null);
    setMfaLoading(true);
    try {
      await apiRequest('/auth/mfa/disable', {
        method: 'POST',
        body: { currentPassword: disablePwd, code: mfaCode.trim() }
      });
      setDisablePwd('');
      setMfaCode('');
      await refresh();
      success('Multi-factor authentication disabled.');
    } catch (err) {
      setMfaError(err instanceof ApiError ? err.message : 'Unable to disable MFA.');
    } finally {
      setMfaLoading(false);
    }
  };

  return (
    <AdminLayout title="Account Security" subtitle="Manage your password and TOTP multi-factor authentication">
      <div className="max-w-2xl space-y-5">
        {mfaRequiredForOwner && user?.role === 'OWNER' && !user.mfaEnabled && (
          <Alert variant="warning" title="Owner MFA Required">
            Multi-factor authentication is enforced for Owner accounts. Enroll an authenticator app below to unlock all admin features.
          </Alert>
        )}

        {/* MFA Section */}
        <section className="space-y-4 rounded-lg border border-line bg-surface p-5">
          <div className="flex items-center justify-between border-b border-line-subtle pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-accent" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                Two-Factor Authentication (TOTP)
              </h2>
            </div>
            <Badge tone={user?.mfaEnabled ? 'emerald' : 'amber'}>
              {user?.mfaEnabled ? 'Enabled' : 'Not enabled'}
            </Badge>
          </div>
          <p className="text-xs leading-relaxed text-ink-secondary">
            Protect your account with a 6-digit rotating code from Google Authenticator, 1Password, Authy, or any standard TOTP app.
          </p>

          {mfaError && <Alert variant="error">{mfaError}</Alert>}

          {!user?.mfaEnabled ? (
            !mfaSecret ? (
              <Button variant="accent" size="sm" loading={mfaLoading} onClick={() => void startMfaSetup()}>
                Set Up Authenticator App
              </Button>
            ) : (
              <form onSubmit={enableMfa} className="space-y-4 rounded-md border border-line bg-inset p-4">
                <div>
                  <p className="text-xs font-medium text-ink-secondary">Manual Setup Key (Base32):</p>
                  <code className="mt-1.5 block break-all rounded-md border border-line bg-canvas px-3 py-2 font-mono text-xs text-mint">
                    {mfaSecret}
                  </code>
                </div>
                {otpauthUri && (
                  <p className="break-all text-[11px] text-ink-muted">
                    OTPAuth URI: <span className="font-mono">{otpauthUri}</span>
                  </p>
                )}
                <Input
                  label="Verification Code (6 digits)"
                  required
                  maxLength={6}
                  inputMode="numeric"
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="max-w-[180px] font-mono tracking-widest"
                />
                <div className="flex gap-2">
                  <Button type="submit" variant="primary" size="sm" loading={mfaLoading}>
                    Verify &amp; Enable MFA
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setMfaSecret(null)}>
                    Cancel
                  </Button>
                </div>
              </form>
            )
          ) : (
            <form onSubmit={disableMfa} className="space-y-3 rounded-md border border-line bg-inset p-4">
              <p className="text-xs text-ink-secondary">
                To disable MFA, confirm your password and a current 6-digit code.
              </p>
              <Input
                label="Current Password"
                type="password"
                required
                value={disablePwd}
                onChange={(e) => setDisablePwd(e.target.value)}
              />
              <Input
                label="Authenticator Code"
                required
                maxLength={6}
                inputMode="numeric"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="max-w-[180px] font-mono tracking-widest"
              />
              <Button type="submit" variant="danger" size="sm" loading={mfaLoading}>
                Disable MFA
              </Button>
            </form>
          )}
        </section>

        {/* Change Password */}
        <section className="space-y-4 rounded-lg border border-line bg-surface p-5">
          <h2 className="border-b border-line-subtle pb-3 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
            Change Password
          </h2>
          {pwdError && <Alert variant="error">{pwdError}</Alert>}
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <Input
              label="Current Password"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
            <Input
              label="New Password"
              type="password"
              required
              minLength={12}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              hint="Minimum 12 characters with at least one letter and one number."
            />
            <Input
              label="Confirm New Password"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            <Button type="submit" variant="primary" size="sm" loading={pwdSaving}>
              Update Password
            </Button>
          </form>
        </section>
      </div>
    </AdminLayout>
  );
}
