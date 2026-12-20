import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Mail, MapPin, Phone } from 'lucide-react';
import { PublicLayout } from '../../components/public/PublicLayout';
import { useSite } from '../../context/SiteContext';
import { useSeo } from '../../lib/seo';

export function AboutPage() {
  const { site } = useSite();

  useSeo({
    title: site?.seo.titleTemplate.replace('%s', 'About') || 'About | Synexus Softwares',
    description: site?.companyDescription || site?.seo.defaultDescription,
    canonicalPath: '/about'
  });

  const paragraphs = (site?.aboutContent || site?.companyDescription || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const hasBusinessDetails = Boolean(
    site?.publicEmail || site?.phone || site?.address || site?.businessHours
  );

  return (
    <PublicLayout>
      <div className="border-b border-line-subtle bg-sidebar/50">
        <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-accent">
            Company
          </p>
          <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            {site?.aboutTitle || `About ${site?.businessName || 'Synexus Softwares'}`}
          </h1>
          {site?.tagline && (
            <p className="mt-3 text-base text-ink-secondary sm:text-lg">{site.tagline}</p>
          )}
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="space-y-5 text-sm leading-relaxed text-ink-secondary sm:text-base">
          {paragraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>

        {hasBusinessDetails && (
          <div className="mt-12 rounded-lg border border-line bg-surface p-6 sm:p-8">
            <h2 className="border-b border-line-subtle pb-3 text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
              Business Information
            </h2>
            <dl className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
              {site?.publicEmail && (
                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  <div>
                    <dt className="text-[11px] uppercase tracking-wider text-ink-muted">Email</dt>
                    <dd className="mt-0.5 text-sm text-ink">
                      <a href={`mailto:${site.publicEmail}`} className="hover:text-accent">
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
                    <dd className="mt-0.5 text-sm text-ink">
                      <a href={`tel:${site.phone}`} className="hover:text-accent">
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
                    <dt className="text-[11px] uppercase tracking-wider text-ink-muted">Address</dt>
                    <dd className="mt-0.5 text-sm text-ink">{site.address}</dd>
                  </div>
                </div>
              )}
              {site?.businessHours && (
                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  <div>
                    <dt className="text-[11px] uppercase tracking-wider text-ink-muted">Business Hours</dt>
                    <dd className="mt-0.5 text-sm text-ink">{site.businessHours}</dd>
                  </div>
                </div>
              )}
            </dl>
          </div>
        )}

        <div className="mt-12 flex flex-wrap items-center gap-3">
          <Link
            to="/products"
            className="inline-flex items-center gap-2 rounded-md bg-accent px-5 py-2.5 text-sm font-semibold text-[#0b0f0e] hover:bg-accent-hover"
          >
            Explore Products
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 rounded-md border border-line bg-surface px-5 py-2.5 text-sm font-medium text-ink hover:border-line-strong hover:bg-elevated"
          >
            Contact Us
          </Link>
        </div>
      </div>
    </PublicLayout>
  );
}
