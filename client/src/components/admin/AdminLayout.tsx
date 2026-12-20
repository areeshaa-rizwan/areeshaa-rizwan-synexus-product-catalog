import { useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  FolderTree,
  Image as ImageIcon,
  Inbox,
  Users,
  Settings,
  ScrollText,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  ExternalLink
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  group: 'workspace' | 'admin' | 'account';
  ownerOnly?: boolean;
}

const navItems: NavItem[] = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'workspace' },
  { to: '/admin/products', label: 'Products', icon: Package, group: 'workspace' },
  { to: '/admin/categories', label: 'Categories', icon: FolderTree, group: 'workspace' },
  { to: '/admin/media', label: 'Media Library', icon: ImageIcon, group: 'workspace' },
  { to: '/admin/inquiries', label: 'Inquiries', icon: Inbox, group: 'workspace' },
  { to: '/admin/users', label: 'Users', icon: Users, group: 'admin', ownerOnly: true },
  { to: '/admin/settings', label: 'Settings', icon: Settings, group: 'admin', ownerOnly: true },
  { to: '/admin/audit', label: 'Audit Logs', icon: ScrollText, group: 'admin', ownerOnly: true },
  { to: '/admin/security', label: 'Account Security', icon: ShieldCheck, group: 'account' }
];

export function AdminLayout({
  title,
  subtitle,
  actions,
  children
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { user, logout } = useAuth();
  const { success } = useToast();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const visibleItems = navItems.filter((item) => !item.ownerOnly || user?.role === 'OWNER');
  const workspaceItems = visibleItems.filter((i) => i.group === 'workspace');
  const adminItems = visibleItems.filter((i) => i.group === 'admin');
  const accountItems = visibleItems.filter((i) => i.group === 'account');

  const handleLogout = async () => {
    await logout();
    success('Signed out successfully.');
    navigate('/admin/login');
  };

  const renderNavGroup = (label: string, items: NavItem[]) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-0.5">
        <p className="px-2.5 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-muted">
          {label}
        </p>
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `group flex items-center gap-2.5 rounded-md border px-2.5 py-2 text-[13px] font-medium transition-colors ${
                isActive
                  ? 'border-accent/25 bg-accent/10 text-mint'
                  : 'border-transparent text-ink-secondary hover:bg-surface hover:text-ink'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <item.icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-accent' : 'text-ink-muted group-hover:text-ink-secondary'
                  }`}
                  strokeWidth={1.8}
                />
                <span className="truncate">{item.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-line-subtle bg-sidebar text-ink">
      {/* Brand Header */}
      <div className="flex h-14 items-center justify-between border-b border-line-subtle px-4">
        <Link to="/admin/dashboard" className="flex items-center gap-2.5 min-w-0">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-accent/30 bg-accent/12 text-accent">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.3">
              <path d="M5 7.5L12 3.5L19 7.5V16.5L12 20.5L5 16.5V7.5Z" />
              <path d="M12 12L19 7.5M12 12V20.5M12 12L5 7.5" strokeOpacity="0.6" />
            </svg>
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold leading-none tracking-tight text-ink">
              Synexus
            </p>
            <p className="mt-1 truncate font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
              {user?.role ?? 'Staff'} Console
            </p>
          </div>
        </Link>
        <button
          type="button"
          className="rounded-md p-1 text-ink-muted hover:bg-surface hover:text-ink lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation Groups */}
      <nav aria-label="Admin navigation" className="flex-1 space-y-3 overflow-y-auto px-2.5 py-3">
        {renderNavGroup('Catalog', workspaceItems)}
        {renderNavGroup('Administration', adminItems)}
        {renderNavGroup('Account', accountItems)}
      </nav>

      {/* Footer User Area */}
      <div className="space-y-2 border-t border-line-subtle p-2.5">
        <Link
          to="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:bg-surface hover:text-ink"
        >
          <span>View Public Site</span>
          <ExternalLink className="h-3.5 w-3.5 text-ink-muted" />
        </Link>

        <div className="rounded-md border border-line-subtle bg-inset px-2.5 py-2">
          <p className="truncate text-xs font-medium text-ink">{user?.name}</p>
          <p className="truncate font-mono text-[10px] text-ink-muted">{user?.email}</p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:bg-danger/10 hover:text-[#f0a3a3] cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Desktop Compact Sidebar */}
      <aside className="hidden w-56 shrink-0 lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSidebarOpen(false);
          }}
        >
          <div className="fixed inset-0 bg-black/70" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-10 h-full w-60 max-w-[82vw]">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-line-subtle bg-canvas/95 backdrop-blur-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                className="rounded-md border border-line bg-surface p-1.5 text-ink-secondary hover:bg-elevated hover:text-ink lg:hidden"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open navigation menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-semibold tracking-tight text-ink">
                  {title}
                </h1>
                {subtitle && <p className="mt-0.5 truncate text-xs text-ink-secondary">{subtitle}</p>}
              </div>
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
