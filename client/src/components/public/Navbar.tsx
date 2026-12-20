import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useSite } from '../../context/SiteContext';

const navLinks = [
  { to: '/', label: 'Home', end: true },
  { to: '/products', label: 'Products' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' }
];

export function BrandMark() {
  const { site } = useSite();
  if (site?.logo?.url) {
    return (
      <img
        src={site.logo.url}
        alt={site.logo.altText || site.businessName}
        className="h-7 w-auto max-w-[140px] object-contain"
      />
    );
  }
  return (
    <span className="flex h-7 w-7 items-center justify-center rounded-md border border-accent/30 bg-accent/12 text-accent">
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.3">
        <path d="M5 7.5L12 3.5L19 7.5V16.5L12 20.5L5 16.5V7.5Z" />
        <path d="M12 12L19 7.5M12 12V20.5M12 12L5 7.5" strokeOpacity="0.6" />
      </svg>
    </span>
  );
}

export function Navbar() {
  const { site } = useSite();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-line-subtle bg-sidebar/95 backdrop-blur-sm">
      <div className="mx-auto flex h-15 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          onClick={() => setOpen(false)}
          className="flex items-center gap-2.5 text-ink transition-opacity hover:opacity-85"
        >
          <BrandMark />
          <span className="text-[14px] font-semibold tracking-tight">
            {site?.businessName || 'Synexus Softwares'}
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `rounded-md border px-3 py-1.5 text-[13px] font-medium transition-colors ${
                  isActive
                    ? 'border-accent/25 bg-accent/10 text-mint'
                    : 'border-transparent text-ink-secondary hover:bg-surface hover:text-ink'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            to="/contact"
            className="inline-flex items-center rounded-md bg-accent px-3.5 py-1.5 text-xs font-semibold text-[#0b0f0e] transition-colors hover:bg-accent-hover"
          >
            Send Inquiry
          </Link>
        </div>

        <button
          type="button"
          className="inline-flex items-center justify-center rounded-md border border-line bg-surface p-1.5 text-ink-secondary hover:text-ink md:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {open && (
        <nav aria-label="Mobile navigation" className="border-t border-line-subtle bg-sidebar px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `rounded-md border px-3 py-2 text-sm font-medium ${
                    isActive
                      ? 'border-accent/25 bg-accent/10 text-mint'
                      : 'border-transparent text-ink-secondary hover:bg-surface hover:text-ink'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
            <Link
              to="/contact"
              onClick={() => setOpen(false)}
              className="mt-2 inline-flex items-center justify-center rounded-md bg-accent px-4 py-2 text-sm font-semibold text-[#0b0f0e]"
            >
              Send Inquiry
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
