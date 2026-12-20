import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { Alert, Button, Input } from '../../components/ui';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ success: true; message: string; devResetUrl?: string }>(
        '/auth/forgot-password',
        { method: 'POST', body: { email: email.trim() } }
      );
      setMessage(res.message);
      setDevResetUrl(res.devResetUrl ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-sm rounded-lg border border-line bg-surface p-7">
        <h1 className="text-base font-semibold text-ink">Forgot Password</h1>
        <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
          Enter your staff email address to receive a single-use password reset link valid for 30 minutes.
        </p>

        {error && (
          <Alert variant="error" className="mt-4">
            {error}
          </Alert>
        )}

        {message ? (
          <div className="mt-5 space-y-4">
            <Alert variant="success">{message}</Alert>
            {devResetUrl && (
              <Alert variant="info" title="Development Reset Link">
                <a href={devResetUrl} className="break-all text-accent underline">
                  {devResetUrl}
                </a>
              </Alert>
            )}
            <Link
              to="/admin/login"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:text-mint"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <Input
              label="Email Address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
            />
            <Button type="submit" variant="primary" loading={submitting} className="w-full">
              Send Reset Link
            </Button>
            <div className="text-center">
              <Link to="/admin/login" className="text-xs text-ink-muted hover:text-ink">
                Back to sign in
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
