import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import { ApiError } from '../../lib/api';
import { Alert, Button, Input } from '../../components/ui';

export function LoginPage() {
  const { user, login } = useAuth();
  const { site } = useSite();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/admin/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [needsMfa, setNeedsMfa] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await login(email.trim(), password, needsMfa ? totpCode.trim() : undefined);
      if (result.mfaSetupRequired) {
        navigate('/admin/security', { replace: true });
      } else {
        navigate(from, { replace: true });
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'MFA_CODE_REQUIRED') {
        setNeedsMfa(true);
        setError('Enter the 6-digit code from your authenticator app to complete sign-in.');
      } else if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to sign in. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-sm rounded-lg border border-line bg-surface p-7">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md border border-accent/30 bg-accent/12 text-accent">
            <Lock className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-ink">Staff Sign In</h1>
            <p className="text-xs text-ink-muted">
              {site?.businessName || 'Synexus Softwares'} Console
            </p>
          </div>
        </div>

        {error && (
          <Alert variant={needsMfa && !totpCode ? 'info' : 'error'} className="mb-5">
            {error}
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email Address"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@company.com"
          />
          <Input
            label="Password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
          />
          {needsMfa && (
            <Input
              label="Authenticator Code (6 digits)"
              type="text"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              required
              autoComplete="one-time-code"
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="font-mono tracking-widest"
            />
          )}

          <div className="flex items-center justify-between text-xs">
            <Link to="/admin/forgot-password" className="font-medium text-accent hover:text-mint">
              Forgot password?
            </Link>
            <Link to="/" className="text-ink-muted hover:text-ink">
              Back to catalog
            </Link>
          </div>

          <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">
            {needsMfa ? 'Verify & Sign In' : 'Sign In'}
          </Button>
        </form>

        <p className="mt-6 border-t border-line-subtle pt-4 text-center text-[11px] text-ink-muted">
          Public registration is disabled. Contact the workspace Owner for an invitation.
        </p>
      </div>
    </div>
  );
}
