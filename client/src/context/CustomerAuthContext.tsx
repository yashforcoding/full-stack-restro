import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  api,
  type Customer,
  type CustomerRegisterPayload,
} from '../lib/api';
import { isAbortError } from '../lib/utils';

interface CustomerAuthContextValue {
  customer: Customer | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: CustomerRegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
  updateCustomer: (customer: Customer) => void;
}

const CustomerAuthContext = createContext<CustomerAuthContextValue | undefined>(
  undefined,
);

export function CustomerAuthProvider({ children }: { children: ReactNode }) {
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    api
      .customerSession(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setCustomer(result.customer);
      })
      .catch((error: unknown) => {
        if (isAbortError(error) || controller.signal.aborted) return;
        setCustomer(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const onExpired = () => setCustomer(null);
    window.addEventListener('es:customer-auth-expired', onExpired);
    return () =>
      window.removeEventListener('es:customer-auth-expired', onExpired);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await api.customerLogin(email, password);
    setCustomer(result.customer);
  }, []);

  const register = useCallback(async (payload: CustomerRegisterPayload) => {
    const result = await api.customerRegister(payload);
    setCustomer(result.customer);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.customerLogout();
    } catch {
      // The local session is cleared regardless of network state.
    } finally {
      setCustomer(null);
    }
  }, []);

  const updateCustomer = useCallback((next: Customer) => {
    setCustomer(next);
  }, []);

  const value = useMemo(
    () => ({ customer, loading, login, register, logout, updateCustomer }),
    [customer, loading, login, register, logout, updateCustomer],
  );

  return (
    <CustomerAuthContext.Provider value={value}>
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  const context = useContext(CustomerAuthContext);
  if (!context) {
    throw new Error(
      'useCustomerAuth must be used inside a CustomerAuthProvider.',
    );
  }
  return context;
}
