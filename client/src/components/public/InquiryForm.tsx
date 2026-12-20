import { useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, Send } from 'lucide-react';
import { ApiError, apiRequest } from '../../lib/api';
import { Alert, Button, Input, Textarea } from '../ui';

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `inq_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

export function InquiryForm({
  productId,
  productTitle,
  compact = false
}: {
  productId?: string;
  productTitle?: string;
  compact?: boolean;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState(
    productTitle
      ? `I would like to inquire about ${productTitle}. Please share pricing and availability details.`
      : ''
  );
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [website, setWebsite] = useState(''); // Honeypot
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const idempotencyKeyRef = useRef<string>(generateIdempotencyKey());

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const errs: Record<string, string> = {};

    if (name.trim().length < 2) errs.name = 'Please enter your name.';
    if (!email.trim() && !phone.trim()) {
      errs.email = 'Please provide at least an email address or a phone number.';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = 'Please enter a valid email address.';
    }
    if (message.trim().length < 5) {
      errs.message = 'Please enter a short message (at least 5 characters).';
    }
    if (!privacyAccepted) {
      errs.privacyAccepted = 'Please acknowledge the privacy notice to continue.';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await apiRequest<{
        success: true;
        data: { accepted: boolean; referenceId: string; duplicate: boolean };
      }>('/inquiries', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKeyRef.current },
        body: {
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          productId: productId || null,
          message: message.trim(),
          privacyAccepted,
          website,
          idempotencyKey: idempotencyKeyRef.current
        }
      });
      setSubmittedRef(res.data.referenceId);
      setName('');
      setEmail('');
      setPhone('');
      setMessage('');
      setPrivacyAccepted(false);
      idempotencyKeyRef.current = generateIdempotencyKey();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
        setFormError(err.message);
      } else {
        setFormError('Could not submit your inquiry right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRef) {
    return (
      <div className="rounded-lg border border-accent/35 bg-accent/10 p-6 text-ink">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-mint">Inquiry received</h3>
            <p className="text-xs leading-relaxed text-ink-secondary">
              Thank you for contacting us. Your message has been recorded and our team will respond using your provided contact details.
            </p>
            <p className="font-mono text-[11px] text-ink-muted">Reference: {submittedRef}</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-2"
              onClick={() => setSubmittedRef(null)}
            >
              Send another inquiry
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {formError && <Alert variant="error">{formError}</Alert>}

      {productTitle && (
        <div className="rounded-md border border-accent/28 bg-accent/10 px-3.5 py-2 text-xs text-mint">
          Inquiry regarding: <span className="font-semibold text-ink">{productTitle}</span>
        </div>
      )}

      {/* Honeypot field hidden from human users */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="company-website-hp">Website</label>
        <input
          id="company-website-hp"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>

      <Input
        label="Full Name"
        required
        placeholder="Your name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={fieldErrors.name}
        autoComplete="name"
      />

      <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
        <Input
          label="Email Address"
          type="email"
          placeholder="you@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={fieldErrors.email}
          hint="Email or phone required"
          autoComplete="email"
        />
        <Input
          label="Phone / WhatsApp"
          type="tel"
          placeholder="+92 300 0000000"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          error={fieldErrors.phone}
          autoComplete="tel"
        />
      </div>

      <Textarea
        label="Message"
        required
        rows={compact ? 4 : 5}
        placeholder="Tell us about your requirements, timeline, or questions..."
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        error={fieldErrors.message}
      />

      <div className="space-y-1">
        <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-ink-secondary">
          <input
            type="checkbox"
            checked={privacyAccepted}
            onChange={(e) => setPrivacyAccepted(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-line"
          />
          <span>
            I agree that the contact details submitted here will be used solely by Synexus Softwares to respond to my inquiry.
          </span>
        </label>
        {fieldErrors.privacyAccepted && (
          <p role="alert" className="text-xs text-[#f0a3a3]">
            {fieldErrors.privacyAccepted}
          </p>
        )}
      </div>

      <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full sm:w-auto">
        <Send className="h-4 w-4" />
        Submit Inquiry
      </Button>
    </form>
  );
}
