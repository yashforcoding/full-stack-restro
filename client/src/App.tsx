import { MotionConfig } from 'framer-motion';
import { lazy, Suspense, type ReactNode } from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { BrandLoader } from './components/ui/BrandLoader';
import { AuthProvider, useAuth } from './context/AuthContext';
import {
  CustomerAuthProvider,
  useCustomerAuth,
} from './context/CustomerAuthContext';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';

// The staff portal is split out of the public bundle and loaded on demand.
const AdminLoginPage = lazy(() =>
  import('./pages/admin/AdminLoginPage').then((module) => ({
    default: module.AdminLoginPage,
  })),
);
const AdminDashboard = lazy(() =>
  import('./pages/admin/AdminDashboard').then((module) => ({
    default: module.AdminDashboard,
  })),
);

const SignInPage = lazy(() =>
  import('./pages/account/SignInPage').then((module) => ({
    default: module.SignInPage,
  })),
);
const RegisterPage = lazy(() =>
  import('./pages/account/RegisterPage').then((module) => ({
    default: module.RegisterPage,
  })),
);
const AccountPage = lazy(() =>
  import('./pages/account/AccountPage').then((module) => ({
    default: module.AccountPage,
  })),
);

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { admin, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <BrandLoader label="Opening the reservation book" />;
  }

  if (!admin) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
}

function ProtectedCustomerRoute({ children }: { children: ReactNode }) {
  const { customer, loading } = useCustomerAuth();
  const location = useLocation();

  if (loading) {
    return <BrandLoader label="Opening your account" />;
  }

  if (!customer) {
    return (
      <Navigate to="/account/login" replace state={{ from: location.pathname }} />
    );
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <AuthProvider>
          <CustomerAuthProvider>
            <Suspense fallback={<BrandLoader label="Opening Ember & Spice" />}>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/account/login" element={<SignInPage />} />
                <Route path="/account/register" element={<RegisterPage />} />
                <Route
                  path="/account"
                  element={
                    <ProtectedCustomerRoute>
                      <AccountPage />
                    </ProtectedCustomerRoute>
                  }
                />
                <Route path="/account/*" element={<Navigate to="/account" replace />} />
                <Route path="/admin/login" element={<AdminLoginPage />} />
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute>
                      <AdminDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route path="/admin/*" element={<Navigate to="/admin" replace />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </CustomerAuthProvider>
        </AuthProvider>
      </MotionConfig>
    </BrowserRouter>
  );
}
