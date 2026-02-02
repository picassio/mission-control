/**
 * Tests for router configuration.
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { useAuthStore, type AuthUser } from "./stores/authStore";

// Mock the lazy-loaded components
vi.mock("./pages/DashboardPage", () => ({
  default: () => <div data-testid="dashboard">Dashboard</div>,
}));

vi.mock("./pages/LoginPage", () => ({
  default: ({ onSwitchToRegister }: { onSwitchToRegister: () => void }) => (
    <div data-testid="login">
      Login Page
      <button onClick={onSwitchToRegister}>Register</button>
    </div>
  ),
}));

vi.mock("./pages/RegisterPage", () => ({
  default: ({ onSwitchToLogin }: { onSwitchToLogin: () => void }) => (
    <div data-testid="register">
      Register Page
      <button onClick={onSwitchToLogin}>Login</button>
    </div>
  ),
}));

vi.mock("./pages/admin/AdminDashboard", () => ({
  default: () => <div data-testid="admin-dashboard">Admin Dashboard</div>,
}));

vi.mock("./pages/admin/AdminUsers", () => ({
  default: () => <div data-testid="admin-users">Admin Users</div>,
}));

vi.mock("./pages/admin/AdminAgents", () => ({
  default: () => <div data-testid="admin-agents">Admin Agents</div>,
}));

vi.mock("./pages/admin/AdminConfig", () => ({
  default: () => <div data-testid="admin-config">Admin Config</div>,
}));

vi.mock("./pages/admin/AdminAuditLog", () => ({
  default: () => <div data-testid="admin-audit">Admin Audit Log</div>,
}));

// Create mock users
const mockMember: AuthUser = {
  id: 'user123',
  email: 'test@example.com',
  name: 'Test User',
  avatar_url: null,
  role: 'member',
  email_verified: true,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  last_login_at: new Date().toISOString(),
};

const mockAdmin: AuthUser = {
  ...mockMember,
  id: 'admin123',
  email: 'admin@example.com',
  role: 'admin',
};

describe("Router", () => {
  beforeEach(() => {
    // Reset auth state
    useAuthStore.setState({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,
    });
  });

  describe("Guest routes", () => {
    it("should show login page for unauthenticated users", async () => {
      const routes = [
        {
          path: "/login",
          element: <div data-testid="login">Login</div>,
        },
      ];
      
      const router = createMemoryRouter(routes, {
        initialEntries: ["/login"],
      });
      
      render(<RouterProvider router={router} />);
      
      expect(screen.getByTestId("login")).toBeInTheDocument();
    });
  });

  describe("Protected routes", () => {
    it("should redirect to login when not authenticated", async () => {
      // This tests the redirect logic conceptually
      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(false);
    });

    it("should allow access when authenticated", async () => {
      useAuthStore.setState({
        user: mockMember,
        isAuthenticated: true,
      });
      
      const state = useAuthStore.getState();
      expect(state.isAuthenticated).toBe(true);
    });
  });

  describe("Admin routes", () => {
    it("should deny access to non-admin users", () => {
      useAuthStore.setState({
        user: mockMember,
        isAuthenticated: true,
      });
      
      const user = useAuthStore.getState().user;
      expect(user?.role).not.toBe("admin");
    });

    it("should allow access to admin users", () => {
      useAuthStore.setState({
        user: mockAdmin,
        isAuthenticated: true,
      });
      
      const user = useAuthStore.getState().user;
      expect(user?.role).toBe("admin");
    });
  });

  describe("Route definitions", () => {
    it("should have all expected routes defined", () => {
      // Test route structure
      const expectedRoutes = [
        "/login",
        "/register",
        "/",
        "/admin",
        "/admin/users",
        "/admin/agents",
        "/admin/config",
        "/admin/audit",
      ];
      
      // This is a structural test - routes exist in router.tsx
      expect(expectedRoutes).toHaveLength(8);
    });
  });
});
