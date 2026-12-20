import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiError, apiRequest } from '../../lib/api';
import { Alert, Button, Input } from '../../components/ui';

export function AcceptInvitePage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!token) {
      setError('Invitation token is missing from the link.');
      return;
    }
    if (password.length < 12 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setError('Password must be at least 12 characters and include at least one letter and one number.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/auth/accept-invite', {
        method: 'POST',
        body: { token, ...(name.trim() ? { name: name.trim() } : {}), password }
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to accept invitation.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-sm rounded-lg border border-line bg-surface p-7">
        <h1 className="text-base font-semibold text-ink">Accept Staff Invitation</h1>
        <p className="mt-1 text-xs text-ink-secondary">
          Complete your profile and choose a password to activate your Synexus Admin account.
        </p>

        {error && (
          <Alert variant="error" className="mt-4">
            {error}
          </Alert>
        )}

        {done ? (
          <div className="mt-5 space-y-4">
            <Alert variant="success">
              Account activated. You can now sign in to the admin workspace.
            </Alert>
            <Link
              to="/admin/login"
              className="inline-flex w-full items-center justify-center rounded-md bg-accent px-4 py-2 text-sm font-semibold text-[#0b0f0e] hover:bg-accent-hover"
            >
              Go to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <Input
              label="Full Name (optional override)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your full name"
            />
            <Input
              label="Password"
              type="password"
              required
              minLength={12}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              hint="Minimum 12 characters with at least one letter and number."
            />
            <Input
              label="Confirm Password"
              type="password"
              required
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
            <Button type="submit" variant="primary" loading={submitting} className="w-full">
              Activate Account
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
