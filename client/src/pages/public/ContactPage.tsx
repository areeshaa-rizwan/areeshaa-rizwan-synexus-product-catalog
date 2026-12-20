import { ArrowUpRight, Clock, Mail, MapPin, Phone } from 'lucide-react';
import { PublicLayout } from '../../components/public/PublicLayout';
import { InquiryForm } from '../../components/public/InquiryForm';
import { WhatsAppButton } from '../../components/public/WhatsAppButton';
import { useSite } from '../../context/SiteContext';
import { useSeo } from '../../lib/seo';

export function ContactPage() {
  const { site } = useSite();

  useSeo({
    title: site?.seo.titleTemplate.replace('%s', 'Contact') || 'Contact | Synexus Softwares',
    description:
      site?.contactIntro ||
      `Contact ${site?.businessName || 'Synexus Softwares'} with product or licensing inquiries.`,
    canonicalPath: '/contact'
  });

  const socials = [
    { label: 'LinkedIn', url: site?.socialLinks?.linkedin },
    { label: 'GitHub', url: site?.socialLinks?.github },
    { label: 'X', url: site?.socialLinks?.x },
    { label: 'Facebook', url: site?.socialLinks?.facebook },
    { label: 'Instagram', url: site?.socialLinks?.instagram },
    { label: 'YouTube', url: site?.socialLinks?.youtube }
  ].filter((s) => Boolean(s.url));

  const hasDirectDetails = Boolean(
    site?.publicEmail || site?.phone || site?.address || site?.businessHours || site?.whatsappNumber
  );

  return (
    <PublicLayout>
      <div className="border-b border-line-subtle bg-sidebar/50">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-accent">
            Get in Touch
          </p>
          <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-ink">Contact Us</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-secondary sm:text-base">
            {site?.contactIntro ||
              'Have a question about a product, specification, or pricing? Submit an inquiry and our team will get back to you.'}
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="rounded-lg border border-line bg-surface p-6 sm:p-7">
              <h2 className="text-base font-semibold text-ink">Send an Inquiry</h2>
              <p className="mt-1 text-xs text-ink-secondary">
                Provide your email address or phone number so we can respond promptly.
              </p>
              <div className="mt-6">
                <InquiryForm />
              </div>
            </div>
          </div>

          <div className="space-y-5 lg:col-span-5">
            {hasDirectDetails && (
              <div className="rounded-lg border border-line bg-surface p-6">
                <h2 className="border-b border-line-subtle pb-3 text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  Direct Contact Details
                </h2>
                <dl className="mt-5 space-y-4 text-sm">
                  {site?.publicEmail && (
                    <div className="flex items-start gap-3">
                      <Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                      <div>
                        <dt className="text-[11px] uppercase tracking-wider text-ink-muted">Email</dt>
                        <dd className="mt-0.5">
                          <a href={`mailto:${site.publicEmail}`} className="break-all text-ink hover:text-accent">
                            {site.publicEmail}
                          </a>
                        </dd>
                      </div>
                    </div>
                  )}
                  {site?.phone && (
                    <div className="flex items-start gap-3">
                      <Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                      <div>
                        <dt className="text-[11px] uppercase tracking-wider text-ink-muted">Phone</dt>
                        <dd className="mt-0.5">
                          <a href={`tel:${site.phone}`} className="text-ink hover:text-accent">
                            {site.phone}
                          </a>
                        </dd>
                      </div>
                    </div>
                  )}
                  {site?.address && (
                    <div className="flex items-start gap-3">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                      <div>
                        <dt className="text-[11px] uppercase tracking-wider text-ink-muted">Office Address</dt>
                        <dd className="mt-0.5 text-ink">{site.address}</dd>
                      </div>
                    </div>
                  )}
                  {site?.businessHours && (
                    <div className="flex items-start gap-3">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                      <div>
                        <dt className="text-[11px] uppercase tracking-wider text-ink-muted">Business Hours</dt>
                        <dd className="mt-0.5 text-ink">{site.businessHours}</dd>
                      </div>
                    </div>
                  )}
                </dl>

                <div className="mt-6">
                  <WhatsAppButton label="Chat on WhatsApp" className="w-full" />
                </div>
              </div>
            )}

            {socials.length > 0 && (
              <div className="rounded-lg border border-line bg-surface p-6">
                <h2 className="border-b border-line-subtle pb-3 text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
                  Social Channels
                </h2>
                <div className="mt-4 flex flex-wrap gap-2">
                  {socials.map((item) => (
                    <a
                      key={item.label}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-line bg-inset px-3 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:border-accent/40 hover:text-mint"
                    >
                      {item.label}
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
}
