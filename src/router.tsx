/**
 * Application router configuration.
 */

import { createBrowserRouter, Navigate, Outlet } from "react-router-dom";
import { useAuthStore } from "./stores/authStore";
import { ErrorBoundary, ErrorFallback } from "./components/ErrorBoundary";

// Lazy load pages for code splitting
import { lazy, Suspense, ReactNode } from "react";
import { LoadingPage } from "./components/LoadingStates";

// Pages
const Dashboard = lazy(() => import("./pages/DashboardPage"));
const Login = lazy(() => import("./pages/LoginPage"));
const Register = lazy(() => import("./pages/RegisterPage"));
const Settings = lazy(() => import("./pages/SettingsPage"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));
const AdminAgents = lazy(() => import("./pages/admin/AdminAgents"));
const AdminConfig = lazy(() => import("./pages/admin/AdminConfig"));
const AdminAuditLog = lazy(() => import("./pages/admin/AdminAuditLog"));

// ============================================
// Route Guards
// ============================================

function ProtectedRoute({ children }: { children?: ReactNode }) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  
  return children ? <>{children}</> : <Outlet />;
}

function AdminRoute({ children }: { children?: ReactNode }) {
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  
  if (user?.role !== "admin") {
    return <Navigate to="/" replace />;
  }
  
  return children ? <>{children}</> : <Outlet />;
}

function GuestRoute({ children }: { children?: ReactNode }) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  
  return children ? <>{children}</> : <Outlet />;
}

// ============================================
// Suspense Wrapper
// ============================================

function SuspenseWrapper({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<LoadingPage message="Loading..." />}>
      {children}
    </Suspense>
  );
}

// ============================================
// Router Configuration
// ============================================

export const router = createBrowserRouter([
  // Public routes
  {
    path: "/login",
    element: (
      <GuestRoute>
        <SuspenseWrapper>
          <Login onSwitchToRegister={() => window.location.href = "/register"} />
        </SuspenseWrapper>
      </GuestRoute>
    ),
    errorElement: <ErrorFallback />,
  },
  {
    path: "/register",
    element: (
      <GuestRoute>
        <SuspenseWrapper>
          <Register onSwitchToLogin={() => window.location.href = "/login"} />
        </SuspenseWrapper>
      </GuestRoute>
    ),
    errorElement: <ErrorFallback />,
  },
  
  // Protected routes
  {
    path: "/",
    element: (
      <ProtectedRoute>
        <ErrorBoundary>
          <SuspenseWrapper>
            <Outlet />
          </SuspenseWrapper>
        </ErrorBoundary>
      </ProtectedRoute>
    ),
    errorElement: <ErrorFallback />,
    children: [
      {
        index: true,
        element: <Dashboard />,
      },
      {
        path: "settings",
        element: <Settings />,
      },
    ],
  },
  
  // Admin routes
  {
    path: "/admin",
    element: (
      <AdminRoute>
        <ErrorBoundary>
          <SuspenseWrapper>
            <Outlet />
          </SuspenseWrapper>
        </ErrorBoundary>
      </AdminRoute>
    ),
    errorElement: <ErrorFallback />,
    children: [
      {
        index: true,
        element: <AdminDashboard />,
      },
      {
        path: "users",
        element: <AdminUsers />,
      },
      {
        path: "agents",
        element: <AdminAgents />,
      },
      {
        path: "config",
        element: <AdminConfig />,
      },
      {
        path: "audit",
        element: <AdminAuditLog />,
      },
    ],
  },
  
  // Catch all - redirect to home
  {
    path: "*",
    element: <Navigate to="/" replace />,
  },
]);

export default router;
