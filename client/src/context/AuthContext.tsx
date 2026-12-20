import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { ApiError, apiRequest } from '../lib/api';
import type { UserDTO } from '../types/api';

interface AuthContextValue {
  user: UserDTO | null;
  mfaVerified: boolean;
  mfaRequiredForOwner: boolean;
  loading: boolean;
  refresh: () => Promise<void>;
  login: (email: string, password: string, totpCode?: string) => Promise<{ mfaSetupRequired: boolean }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserDTO | null>(null);
  const [mfaVerified, setMfaVerified] = useState(true);
  const [mfaRequiredForOwner, setMfaRequiredForOwner] = useState(false);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await apiRequest<{
        success: true;
        data: { user: UserDTO; mfaVerified: boolean; mfaRequiredForOwner: boolean };
      }>('/auth/me');
      setUser(res.data.user);
      setMfaVerified(res.data.mfaVerified);
      setMfaRequiredForOwner(res.data.mfaRequiredForOwner);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(async (email: string, password: string, totpCode?: string) => {
    const res = await apiRequest<{
      success: true;
      data: { user: UserDTO; mfaSetupRequired: boolean };
    }>('/auth/login', {
      method: 'POST',
      body: { email, password, ...(totpCode ? { totpCode } : {}) }
    });
    setUser(res.data.user);
    setMfaVerified(!res.data.mfaSetupRequired);
    return { mfaSetupRequired: res.data.mfaSetupRequired };
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      setMfaVerified(true);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, mfaVerified, mfaRequiredForOwner, loading, refresh, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
