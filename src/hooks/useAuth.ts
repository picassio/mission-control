/**
 * useAuth Hook
 * React hook for authentication state and actions
 */

import { useState, useEffect, useCallback } from "react";
import { authApi, type AuthUser } from "../lib/api";
import type { Session } from "@supabase/supabase-js";

/**
 * Map internal error messages to user-friendly messages
 * Prevents information disclosure from backend errors
 */
function getAuthErrorMessage(internalError: string): string {
  const errorMap: Record<string, string> = {
    "Invalid login credentials": "Invalid email or password",
    "Email not confirmed": "Please verify your email address",
    "User already registered": "An account with this email already exists",
    "Password should be at least 6 characters":
      "Password must be at least 6 characters",
  };

  // Check for partial matches
  for (const [key, value] of Object.entries(errorMap)) {
    if (internalError.toLowerCase().includes(key.toLowerCase())) {
      return value;
    }
  }

  // Default generic error
  return "Authentication failed. Please try again.";
}

interface AuthState {
  user: AuthUser | null;
  session: Session | null;
  loading: boolean;
  error: string | null;
}

interface UseAuthResult extends AuthState {
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (email: string, password: string, name?: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateProfile: (updates: {
    name?: string;
    avatar_url?: string;
  }) => Promise<void>;
  updatePreferences: (updates: Record<string, unknown>) => Promise<void>;
  isAdmin: boolean;
  isMember: boolean;
}

export function useAuth(): UseAuthResult {
  const [state, setState] = useState<AuthState>({
    user: null,
    session: null,
    loading: true,
    error: null,
  });

  // Initialize auth state
  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      try {
        const [session, user] = await Promise.all([
          authApi.getSession(),
          authApi.getUser(),
        ]);

        if (mounted) {
          setState({
            user,
            session,
            loading: false,
            error: null,
          });
        }
      } catch {
        if (mounted) {
          setState((prev) => ({ ...prev, loading: false }));
        }
      }
    };

    initAuth();

    // Listen for auth changes
    const { unsubscribe } = authApi.onAuthStateChange(
      async (event, session) => {
        if (!mounted) return;

        if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
          const user = await authApi.getUser();
          setState({ user, session, loading: false, error: null });
        } else if (event === "SIGNED_OUT") {
          setState({ user: null, session: null, loading: false, error: null });
        }
      },
    );

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const signIn = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setState((prev) => ({ ...prev, loading: true, error: null }));

      const { user, error } = await authApi.signIn({ email, password });

      if (error) {
        // Use generic error message for security - don't leak internal details
        const userFriendlyError = getAuthErrorMessage(error.message);
        setState((prev) => ({
          ...prev,
          loading: false,
          error: userFriendlyError,
        }));
        return false;
      }

      if (user) {
        try {
          const session = await authApi.getSession();
          setState({ user, session, loading: false, error: null });
        } catch {
          // Session retrieval failed but user exists - set user without session
          setState({ user, session: null, loading: false, error: null });
        }
        return true;
      }

      setState((prev) => ({ ...prev, loading: false }));
      return false;
    },
    [],
  );

  const signUp = useCallback(
    async (
      email: string,
      password: string,
      name?: string,
    ): Promise<boolean> => {
      setState((prev) => ({ ...prev, loading: true, error: null }));

      const { user, error } = await authApi.signUp({ email, password, name });

      if (error) {
        // Use generic error message for security
        const userFriendlyError = getAuthErrorMessage(error.message);
        setState((prev) => ({
          ...prev,
          loading: false,
          error: userFriendlyError,
        }));
        return false;
      }

      if (user) {
        try {
          const session = await authApi.getSession();
          setState({ user, session, loading: false, error: null });
        } catch {
          // Session retrieval failed but user exists - set user without session
          setState({ user, session: null, loading: false, error: null });
        }
        return true;
      }

      setState((prev) => ({ ...prev, loading: false }));
      return false;
    },
    [],
  );

  const signOut = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true }));
    await authApi.signOut();
    setState({ user: null, session: null, loading: false, error: null });
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const user = await authApi.getUser();
      setState((prev) => ({ ...prev, user }));
    } catch (err) {
      console.error("Failed to refresh user:", err);
    }
  }, []);

  const updateProfile = useCallback(
    async (updates: { name?: string; avatar_url?: string }) => {
      try {
        await authApi.updateProfile(updates);
        await refreshUser();
      } catch (err) {
        console.error("Failed to update profile:", err);
        throw err; // Re-throw so caller can handle
      }
    },
    [refreshUser],
  );

  const updatePreferences = useCallback(
    async (updates: Record<string, unknown>) => {
      try {
        await authApi.updatePreferences(updates);
        await refreshUser();
      } catch (err) {
        console.error("Failed to update preferences:", err);
        throw err; // Re-throw so caller can handle
      }
    },
    [refreshUser],
  );

  // Safe role checks with validation
  const userRole = state.user?.role;
  const isValidRole =
    userRole &&
    typeof userRole === "string" &&
    ["admin", "member", "viewer"].includes(userRole);

  return {
    ...state,
    signIn,
    signUp,
    signOut,
    refreshUser,
    updateProfile,
    updatePreferences,
    isAdmin: Boolean(isValidRole && userRole === "admin"),
    isMember: Boolean(
      isValidRole && (userRole === "member" || userRole === "admin"),
    ),
  };
}

/**
 * useRequireAuth Hook
 * Redirect to login if not authenticated
 *
 * @deprecated Use ProtectedRoute from router.tsx instead
 */
export function useRequireAuth(redirectTo = "/auth/login") {
  const auth = useAuth();

  useEffect(() => {
    if (!auth.loading && !auth.user) {
      // Use history API instead of full page reload
      window.history.pushState(null, "", redirectTo);
      window.dispatchEvent(new PopStateEvent("popstate"));
    }
  }, [auth.loading, auth.user, redirectTo]);

  return auth;
}

/**
 * useRequireRole Hook
 * Require specific role to access
 *
 * @deprecated Use AdminRoute from router.tsx instead
 */
export function useRequireRole(
  requiredRole: "admin" | "member" | "viewer",
  redirectTo = "/",
) {
  const auth = useAuth();

  const roleHierarchy: Record<string, number> = {
    viewer: 0,
    member: 1,
    admin: 2,
  };

  // Validate role exists and is valid before checking hierarchy
  const userRole = auth.user?.role;
  const hasPermission = Boolean(
    auth.user &&
    userRole &&
    typeof userRole === "string" &&
    roleHierarchy[userRole] !== undefined &&
    roleHierarchy[userRole] >= roleHierarchy[requiredRole],
  );

  useEffect(() => {
    if (!auth.loading && !hasPermission) {
      // Use history API instead of full page reload
      window.history.pushState(null, "", redirectTo);
      window.dispatchEvent(new PopStateEvent("popstate"));
    }
  }, [auth.loading, hasPermission, redirectTo]);

  return { ...auth, hasPermission };
}
