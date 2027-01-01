import { createBrowserRouter, Navigate, Outlet, RouterProvider } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SiteProvider } from './context/SiteContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './components/admin/ProtectedRoute';

// Public Pages
import { HomePage } from './pages/public/HomePage';
import { ProductsPage } from './pages/public/ProductsPage';
import { ProductDetailPage } from './pages/public/ProductDetailPage';
import { CategoryPage } from './pages/public/CategoryPage';
import { AboutPage } from './pages/public/AboutPage';
import { ContactPage } from './pages/public/ContactPage';
import { NotFoundPage } from './pages/public/NotFoundPage';

// Admin Auth Pages
import { LoginPage } from './pages/admin/LoginPage';
import { ForgotPasswordPage } from './pages/admin/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/admin/ResetPasswordPage';
import { AcceptInvitePage } from './pages/admin/AcceptInvitePage';

// Admin Workspace Pages
import { DashboardPage } from './pages/admin/DashboardPage';
import { ProductsListPage } from './pages/admin/ProductsListPage';
import { ProductCreatePage } from './pages/admin/ProductCreatePage';
import { ProductEditPage } from './pages/admin/ProductEditPage';
import { CategoriesPage } from './pages/admin/CategoriesPage';
import { MediaLibraryPage } from './pages/admin/MediaLibraryPage';
import { InquiriesPage } from './pages/admin/InquiriesPage';
import { UsersPage } from './pages/admin/UsersPage';
import { SettingsPage } from './pages/admin/SettingsPage';
import { AuditLogsPage } from './pages/admin/AuditLogsPage';
import { AccountSecurityPage } from './pages/admin/AccountSecurityPage';

function AppLayout() {
  return (
    <ToastProvider>
      <SiteProvider>
        <AuthProvider>
          <Outlet />
        </AuthProvider>
      </SiteProvider>
    </ToastProvider>
  );
}

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      // Public Routes
      { path: '/', element: <HomePage /> },
      { path: '/products', element: <ProductsPage /> },
      { path: '/products/:slug', element: <ProductDetailPage /> },
      { path: '/categories/:slug', element: <CategoryPage /> },
      { path: '/about', element: <AboutPage /> },
      { path: '/contact', element: <ContactPage /> },

      // Admin Public Auth Routes
      { path: '/admin', element: <Navigate to="/admin/dashboard" replace /> },
      { path: '/admin/login', element: <LoginPage /> },
      { path: '/admin/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/admin/reset-password', element: <ResetPasswordPage /> },
      { path: '/admin/accept-invite', element: <AcceptInvitePage /> },

      // Admin Protected Routes (Editor + Owner)
      {
        path: '/admin/dashboard',
        element: (
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        )
      },
      {
        path: '/admin/products',
        element: (
          <ProtectedRoute>
            <ProductsListPage />
          </ProtectedRoute>
        )
      },
      {
        path: '/admin/products/new',
        element: (
          <ProtectedRoute>
            <ProductCreatePage />
          </ProtectedRoute>
        )
      },
      {
        path: '/admin/products/:id/edit',
        element: (
          <ProtectedRoute>
            <ProductEditPage />
          </ProtectedRoute>
        )
      },
      {
        path: '/admin/categories',
        element: (
          <ProtectedRoute>
            <CategoriesPage />
          </ProtectedRoute>
        )
      },
      {
        path: '/admin/media',
        element: (
          <ProtectedRoute>
            <MediaLibraryPage />
          </ProtectedRoute>
        )
      },
      {
        path: '/admin/inquiries',
        element: (
          <ProtectedRoute>
            <InquiriesPage />
          </ProtectedRoute>
        )
      },
      {
        path: '/admin/security',
        element: (
          <ProtectedRoute>
            <AccountSecurityPage />
          </ProtectedRoute>
        )
      },

      // Owner-Only Routes
      {
        path: '/admin/users',
        element: (
          <ProtectedRoute requiredRole="OWNER">
            <UsersPage />
          </ProtectedRoute>
        )
      },
      {
        path: '/admin/settings',
        element: (
          <ProtectedRoute requiredRole="OWNER">
            <SettingsPage />
          </ProtectedRoute>
        )
      },
      {
        path: '/admin/audit',
        element: (
          <ProtectedRoute requiredRole="OWNER">
            <AuditLogsPage />
          </ProtectedRoute>
        )
      },

      // Catch-all 404
      { path: '*', element: <NotFoundPage /> }
    ]
  }
]);

export function App() {
  return <RouterProvider router={router} />;
}

export default App;
