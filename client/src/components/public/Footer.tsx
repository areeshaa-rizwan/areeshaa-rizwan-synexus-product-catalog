import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone, Clock, ArrowUpRight } from 'lucide-react';
import { useSite } from '../../context/SiteContext';
import { BrandMark } from './Navbar';

export function Footer() {
  const { site, categories } = useSite();
  const s = site;

  const socials = [
    { key: 'linkedin', label: 'LinkedIn', url: s?.socialLinks?.linkedin },
    { key: 'github', label: 'GitHub', url: s?.socialLinks?.github },
    { key: 'x', label: 'X', url: s?.socialLinks?.x },
    { key: 'facebook', label: 'Facebook', url: s?.socialLinks?.facebook },
    { key: 'instagram', label: 'Instagram', url: s?.socialLinks?.instagram },
    { key: 'youtube', label: 'YouTube', url: s?.socialLinks?.youtube }
  ].filter((item) => Boolean(item.url));

  const hasContactInfo = Boolean(s?.publicEmail || s?.phone || s?.address || s?.businessHours);

  return (
    <footer className="border-t border-line-subtle bg-sidebar">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5 text-ink">
              <BrandMark />
              <span className="text-[14px] font-semibold tracking-tight">
                {s?.businessName || 'Synexus Softwares'}
              </span>
            </Link>
            <p className="max-w-xs text-xs leading-relaxed text-ink-secondary">
              {s?.companyDescription || s?.tagline}
            </p>
            {socials.length > 0 && (
              <div className="flex flex-wrap gap-3 pt-1">
                {socials.map((item) => (
                  <a
                    key={item.key}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-ink-secondary transition-colors hover:text-accent"
                  >
                    {item.label}
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
              Catalog
            </h3>
            <ul className="mt-4 space-y-2 text-[13px]">
              <li>
                <Link to="/products" className="text-ink-secondary transition-colors hover:text-accent">
                  All Products
                </Link>
              </li>
              {categories.slice(0, 5).map((cat) => (
                <li key={cat.id}>
                  <Link
                    to={`/categories/${cat.slug}`}
                    className="text-ink-secondary transition-colors hover:text-accent"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
              Company
            </h3>
            <ul className="mt-4 space-y-2 text-[13px]">
              <li>
                <Link to="/about" className="text-ink-secondary transition-colors hover:text-accent">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/contact" className="text-ink-secondary transition-colors hover:text-accent">
                  Contact &amp; Inquiries
                </Link>
              </li>
              <li>
                <Link to="/admin/login" className="text-ink-muted transition-colors hover:text-ink">
                  Staff Console
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
              Contact
            </h3>
            {hasContactInfo ? (
              <ul className="mt-4 space-y-2.5 text-xs text-ink-secondary">
                {s?.publicEmail && (
                  <li className="flex items-start gap-2.5">
                    <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                    <a href={`mailto:${s.publicEmail}`} className="break-all hover:text-accent">
                      {s.publicEmail}
                    </a>
                  </li>
                )}
                {s?.phone && (
                  <li className="flex items-start gap-2.5">
                    <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                    <a href={`tel:${s.phone}`} className="hover:text-accent">
                      {s.phone}
                    </a>
                  </li>
                )}
                {s?.address && (
                  <li className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                    <span>{s.address}</span>
                  </li>
                )}
                {s?.businessHours && (
                  <li className="flex items-start gap-2.5">
                    <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                    <span>{s.businessHours}</span>
                  </li>
                )}
              </ul>
            ) : (
              <p className="mt-4 text-xs text-ink-muted">
                Reach our team directly via the{' '}
                <Link to="/contact" className="font-medium text-accent hover:underline">
                  contact inquiry form
                </Link>
                .
              </p>
            )}
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-2 border-t border-line-subtle pt-6 text-[11px] text-ink-muted sm:flex-row sm:items-center">
          <p>
            &copy; {new Date().getFullYear()} {s?.businessName || 'Synexus Softwares'}. All rights reserved.
          </p>
          <p>Informational product catalog — pricing and availability subject to direct confirmation.</p>
        </div>
      </div>
    </footer>
  );
}
