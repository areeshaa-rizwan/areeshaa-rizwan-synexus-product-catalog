import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { AdminLayout } from './AdminLayout';
import { Alert, Skeleton } from '../ui';
import type { UserRole } from '../../types/api';

export function ProtectedRoute({
  children,
  requiredRole
}: {
  children: ReactNode;
  requiredRole?: UserRole;
}) {
  const { user, loading, mfaRequiredForOwner, mfaVerified } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <div className="w-full max-w-sm space-y-3 rounded-lg border border-line bg-surface p-6">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3.5 w-2/3" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  // If production requires Owner MFA and this Owner has not yet completed setup/verification
  if (
    mfaRequiredForOwner &&
    user.role === 'OWNER' &&
    (!user.mfaEnabled || !mfaVerified) &&
    location.pathname !== '/admin/security'
  ) {
    return <Navigate to="/admin/security" replace />;
  }

  if (requiredRole && user.role !== requiredRole) {
    return (
      <AdminLayout title="Access Restricted" subtitle="Insufficient permissions">
        <Alert variant="warning" title="Owner permission required">
          Your account ({user.role}) does not have permission to view this section. Contact an Owner if you need access.
        </Alert>
      </AdminLayout>
    );
  }

  return <>{children}</>;
}
