/**
 * Application router configuration.
 */

import {
  createBrowserRouter,
  Navigate,
  Outlet,
  useNavigate,
} from "react-router-dom";
import { useAuthStore } from "./stores/authStore";
import { ErrorBoundary, ErrorFallback } from "./components/ErrorBoundary";
import {
  initRealtimeSubscriptions,
  cleanupRealtimeSubscriptions,
  startVisibilityHandler,
  stopVisibilityHandler,
} from "./lib/realtimeManager";

// Lazy load pages for code splitting
import { lazy, Suspense, ReactNode, useCallback, useEffect } from "react";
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
const AdminSkills = lazy(() => import("./pages/admin/AdminSkills"));
const AdminBootstrap = lazy(() => import("./pages/admin/AdminBootstrap"));
const AdminLogs = lazy(() => import("./pages/admin/AdminLogs"));
const AgentChat = lazy(() => import("./pages/AgentChatPage"));
const DocumentsPage = lazy(() => import("./pages/DocumentsPage"));

// ============================================
// Route Guards
// ============================================

// Debug logging
const DEBUG_ROUTER = import.meta.env.DEV;
const logRouter = (...args: unknown[]) => {
  if (DEBUG_ROUTER) console.warn("[Router]", ...args);
};

function ProtectedRoute({ children }: { children?: ReactNode }) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isLoading = useAuthStore((state) => state.isLoading);

  // Initialize realtime subscriptions when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      initRealtimeSubscriptions();
      startVisibilityHandler();
      return () => {
        cleanupRealtimeSubscriptions();
        stopVisibilityHandler();
      };
    }
  }, [isAuthenticated]);

  logRouter("ProtectedRoute:", { isLoading, isAuthenticated });

  // Wait for auth state to be determined before redirecting
  if (isLoading) {
    return <LoadingPage message="Checking authentication..." />;
  }

  if (!isAuthenticated) {
    logRouter("ProtectedRoute: redirecting to /login");
    return <Navigate to="/login" replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}

function AdminRoute({ children }: { children?: ReactNode }) {
  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const isLoading = useAuthStore((state) => state.isLoading);

  // Wait for auth state to be determined before redirecting
  if (isLoading) {
    return <LoadingPage message="Checking authentication..." />;
  }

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
  const isLoading = useAuthStore((state) => state.isLoading);

  logRouter("GuestRoute:", { isLoading, isAuthenticated });

  // Wait for auth state to be determined before redirecting
  if (isLoading) {
    return <LoadingPage message="Loading..." />;
  }

  if (isAuthenticated) {
    logRouter("GuestRoute: redirecting to /");
    return <Navigate to="/" replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}

// ============================================
// Login/Register Wrappers with Navigation
// ============================================

function LoginWrapper() {
  const navigate = useNavigate();
  const handleSwitchToRegister = useCallback(() => {
    navigate("/register");
  }, [navigate]);

  return <Login onSwitchToRegister={handleSwitchToRegister} />;
}

function RegisterWrapper() {
  const navigate = useNavigate();
  const handleSwitchToLogin = useCallback(() => {
    navigate("/login");
  }, [navigate]);

  return <Register onSwitchToLogin={handleSwitchToLogin} />;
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
          <LoginWrapper />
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
          <RegisterWrapper />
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
      {
        path: "documents",
        element: <DocumentsPage />,
      },
      {
        path: "agent-chat",
        element: <AgentChat />,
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
        path: "skills",
        element: <AdminSkills />,
      },
      {
        path: "bootstrap",
        element: <AdminBootstrap />,
      },
      {
        path: "config",
        element: <AdminConfig />,
      },
      {
        path: "audit",
        element: <AdminAuditLog />,
      },
      {
        path: "logs",
        element: <AdminLogs />,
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
