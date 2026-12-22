import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useLocation } from 'react-router-dom';
import { api, type AdminUser } from '../lib/api';

interface AuthContextValue {
  admin: AdminUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(isAdminRoute);

  // Only probe the admin session when entering the staff portal, so the
  // public site never fires an expected 401 into the browser console.
  useEffect(() => {
    if (!isAdminRoute) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);

    api
      .adminMe(controller.signal)
      .then((result) => setAdmin(result.admin))
      .catch(() => {
        if (!controller.signal.aborted) setAdmin(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [isAdminRoute]);

  useEffect(() => {
    const onExpired = () => setAdmin(null);
    window.addEventListener('es:auth-expired', onExpired);
    return () => window.removeEventListener('es:auth-expired', onExpired);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await api.adminLogin(email, password);
    setAdmin(result.admin);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.adminLogout();
    } catch {
      // The local session is cleared regardless of network state.
    } finally {
      setAdmin(null);
    }
  }, []);

  const value = useMemo(
    () => ({ admin, loading, login, logout }),
    [admin, loading, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return context;
}
