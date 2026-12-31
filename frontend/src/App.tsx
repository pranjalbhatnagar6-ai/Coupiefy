import type { ReactNode } from 'react';
import { useEffect } from 'react';
import {
  createBrowserRouter,
  Navigate,
  Outlet,
  RouterProvider,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import CouponsPage from './pages/CouponsPage';
import { LoginPage, SignupPage } from './pages/AuthPages';
import { ForgotPasswordPage, VerifyOtpPage } from './pages/OtpPages';
import DashboardPage from './pages/DashboardPage';
import CreateCouponPage from './pages/CreateCouponPage';
import CouponDetailPage from './pages/CouponDetailPage';
import CouponBuyPage from './pages/CouponBuyPage';
import MyOrdersPage from './pages/MyOrdersPage';
import MyActivityPage from './pages/MyActivityPage';
import UploadCouponPage from './pages/UploadCouponPage';
import MyEarningsPage from './pages/MyEarningsPage';
import MyProfilePage from './pages/MyProfilePage';
import SavedCouponsPage from './pages/SavedCouponsPage';
import OrderDetailPage from './pages/OrderDetailPage';
import AdminPage from './pages/AdminPage';
import AdminVerifyPage from './pages/AdminVerifyPage';
import NotFoundPage from './pages/NotFoundPage';
import { useSession } from './lib/session';

/** Spinner shown while the stored token is being validated via /me. */
function SessionGate() {
  return (
    <div className="flex min-h-40 items-center justify-center py-section">
      <span className="font-label text-label-md text-on-surface-muted" role="status">
        Loading…
      </span>
    </div>
  );
}

/**
 * Requires an authenticated session. While the provider is still restoring
 * the stored token, show a spinner instead of bouncing to /login.
 */
function ProtectedRoute({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const location = useLocation();
  if (status === 'restoring') return <SessionGate />;
  if (status === 'unauthenticated') {
    const from = location.pathname + location.search;
    return <Navigate to="/login" replace state={{ from }} />;
  }
  return children ?? <Outlet />;
}

/**
 * Requires the admin role (roadmap §2: admin sees the admin console).
 * Non-admins bounce to their dashboard.
 */
function AdminRoute({ children }: { children: ReactNode }) {
  const { status, isAdmin } = useSession();
  const location = useLocation();
  if (status === 'restoring') return <SessionGate />;
  if (status === 'unauthenticated') {
    const from = location.pathname + location.search;
    return <Navigate to="/login" replace state={{ from }} />;
  }
  if (!isAdmin) return <Navigate to="/dashboard" replace />;
  return children ?? <Outlet />;
}

/**
 * Phase 2 route table (TASK 4). Auth guards wired to the session provider:
 * - /dashboard, /coupons/create, /my-orders, /activity, /orders/:id → ProtectedRoute
 * - /admin, /admin/coupons/:id/verify                     → AdminRoute
 * - /verify-otp, /forgot-password                          → public flows
 */
/**
 * Standalone full-page routes that render without the app shell (header/footer):
 * all four stitch auth references (sign_up / login / forgot_password /
 * email_otp_verification) are centered white cards on their own grey page.
 */
const standaloneRoutes = [
  { path: '/signup', element: <SignupPage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/verify-otp', element: <VerifyOtpPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/auth/google/callback', element: <GoogleCallbackPage /> },
];

/**
 * Phase 2 Google OAuth callback (TASK 3): captures tokens (accessToken,
 * refreshToken, expiresIn, expiresAt, isNew) passed by the backend's
 * /api/auth/google/callback redirect, stores them via the session provider
 * and then sends the user to /dashboard. Missing tokens bounce to /login.
 */
function GoogleCallbackPage() {
  const { receiveGoogleTokens, isAuthenticated } = useSession();
  const navigate = useNavigate();
  const { search } = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(search);
    const accessToken = params.get('accessToken');
    const refreshToken = params.get('refreshToken');

    if (!accessToken || !refreshToken) {
      navigate('/login', { replace: true });
      return;
    }

    receiveGoogleTokens(accessToken, refreshToken);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return null;
}

const router = createBrowserRouter([
  ...standaloneRoutes,
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      {
        path: 'dashboard',
        element: (
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'coupons/create',
        element: (
          <ProtectedRoute>
            <CreateCouponPage />
          </ProtectedRoute>
        ),
      },
      { path: 'coupons', element: <CouponsPage /> },
      {
        path: 'coupons/:id/buy',
        element: <CouponBuyPage />,
      },
      {
        path: 'coupons/:id',
        element: <CouponDetailPage />,
      },
      {
        path: 'my-orders',
        element: (
          <ProtectedRoute>
            <MyOrdersPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'activity',
        element: (
          <ProtectedRoute>
            <MyActivityPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'upload-coupon',
        element: (
          <ProtectedRoute>
            <UploadCouponPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'earnings',
        element: (
          <ProtectedRoute>
            <MyEarningsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'profile',
        element: (
          <ProtectedRoute>
            <MyProfilePage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'saved-coupons',
        element: (
          <ProtectedRoute>
            <SavedCouponsPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'orders/:id',
        element: (
          <ProtectedRoute>
            <OrderDetailPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'admin',
        element: (
          <AdminRoute>
            <AdminPage />
          </AdminRoute>
        ),
      },
      {
        path: 'admin/coupons/:id/verify',
        element: (
          <AdminRoute>
            <AdminVerifyPage />
          </AdminRoute>
        ),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
