/**
 * Authentication state management with Zustand.
 * Wraps Supabase Auth for React state management.
 *
 * Note: Most auth logic is in src/hooks/useAuth.ts
 * This store provides backward compatibility for components using useAuthStore.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { authApi } from "../lib/api";
import type { User, UserRole } from "../lib/database.types";

// ============================================
// Types
// ============================================

export interface AuthUser extends User {
  preferences?: {
    theme: string;
    notifications: object;
    language: string;
    timezone: string;
  };
}

export interface AuthState {
  // State
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  // Actions
  setUser: (user: AuthUser | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  logout: () => void;
  clearError: () => void;
  initialize: () => Promise<void>;
}

// ============================================
// Store
// ============================================

// Track if initialization has started to prevent multiple calls
let initializationStarted = false;

// Debug logging (disable in production)
const DEBUG_AUTH = import.meta.env.DEV;
const logAuth = (...args: unknown[]) => {
  if (DEBUG_AUTH) console.warn("[AuthStore]", ...args);
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set, _get) => ({
      // Initial state - always start with isLoading: true
      user: null,
      isAuthenticated: false,
      isLoading: true,
      error: null,

      // Actions
      setUser: (user) =>
        set({
          user,
          isAuthenticated: !!user,
          isLoading: false,
          error: null,
        }),

      setLoading: (isLoading) => set({ isLoading }),

      setError: (error) => set({ error, isLoading: false }),

      logout: () =>
        set({
          user: null,
          isAuthenticated: false,
          isLoading: false,
          error: null,
        }),

      clearError: () => set({ error: null }),

      initialize: async () => {
        // Prevent multiple initialization calls
        if (initializationStarted) {
          logAuth("initialize() skipped - already started");
          return;
        }
        initializationStarted = true;
        logAuth("initialize() starting...");

        // Always set loading true at start of initialization
        set({ isLoading: true });

        try {
          const user = await authApi.getUser();
          logAuth("initialize() got user:", user?.email || "null");
          set({
            user: user as AuthUser | null,
            isAuthenticated: !!user,
            isLoading: false,
          });
          logAuth("initialize() complete, isAuthenticated:", !!user);
        } catch (err) {
          logAuth("initialize() error:", err);
          // On error, clear any stale auth state
          set({
            user: null,
            isAuthenticated: false,
            isLoading: false,
          });
        }
      },
    }),
    {
      name: "auth-storage",
      partialize: (state) => ({
        // Only persist user data, not auth state
        // Auth state should be verified on each load via initialize()
        user: state.user,
      }),
      // When rehydrating, always keep isLoading: true until initialize() completes
      onRehydrateStorage: () => (state) => {
        if (state) {
          // After rehydration, mark as loading until we verify auth
          state.isLoading = true;
          state.isAuthenticated = false;
        }
      },
    },
  ),
);

// Initialize on load
if (typeof window !== "undefined") {
  useAuthStore.getState().initialize();
}

// ============================================
// Hooks (Legacy compatibility)
// ============================================

/**
 * Hook for authentication actions.
 * For new code, prefer using src/hooks/useAuth.ts directly.
 */
export function useAuth() {
  const store = useAuthStore();

  const login = async (email: string, password: string) => {
    store.setLoading(true);
    store.clearError();

    try {
      const { user, error } = await authApi.signIn({ email, password });

      if (error) {
        store.setError(error.message);
        return { success: false, error: error.message };
      }

      if (user) {
        store.setUser(user as AuthUser);
        return { success: true };
      }

      return { success: false, error: "Login failed" };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Login failed";
      store.setError(message);
      return { success: false, error: message };
    }
  };

  const register = async (email: string, password: string, name?: string) => {
    store.setLoading(true);
    store.clearError();

    try {
      const { user, error } = await authApi.signUp({ email, password, name });

      if (error) {
        store.setError(error.message);
        return { success: false, error: error.message };
      }

      if (user) {
        store.setUser(user as AuthUser);
        return { success: true };
      }

      return { success: false, error: "Registration failed" };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Registration failed";
      store.setError(message);
      return { success: false, error: message };
    }
  };

  const logout = async () => {
    try {
      await authApi.signOut();
    } catch {
      // Ignore errors on logout
    }
    store.logout();
  };

  return {
    // State
    user: store.user,
    isAuthenticated: store.isAuthenticated,
    isLoading: store.isLoading,
    error: store.error,

    // Actions
    login,
    register,
    logout,
    clearError: store.clearError,
  };
}

/**
 * Check if user has a specific role.
 */
export function useHasRole(roles: Array<UserRole>) {
  const user = useAuthStore((state) => state.user);
  return user ? roles.includes(user.role) : false;
}

/**
 * Check if user is admin.
 */
export function useIsAdmin() {
  return useHasRole(["admin"]);
}
