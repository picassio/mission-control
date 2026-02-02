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

export const useAuthStore = create<AuthState>()(
  persist(
    (set, _get) => ({
      // Initial state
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
      
      setLoading: (isLoading) =>
        set({ isLoading }),
      
      setError: (error) =>
        set({ error, isLoading: false }),
      
      logout: () =>
        set({
          user: null,
          isAuthenticated: false,
          isLoading: false,
          error: null,
        }),
      
      clearError: () =>
        set({ error: null }),

      initialize: async () => {
        try {
          const user = await authApi.getUser();
          set({
            user: user as AuthUser | null,
            isAuthenticated: !!user,
            isLoading: false,
          });
        } catch {
          set({ isLoading: false });
        }
      },
    }),
    {
      name: "auth-storage",
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);

// Initialize on load
if (typeof window !== 'undefined') {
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
      const message = error instanceof Error ? error.message : "Registration failed";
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
