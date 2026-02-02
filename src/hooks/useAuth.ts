/**
 * useAuth Hook
 * React hook for authentication state and actions
 */

import { useState, useEffect, useCallback } from 'react';
import { authApi, type AuthUser } from '../lib/api';
import type { Session } from '@supabase/supabase-js';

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
  updateProfile: (updates: { name?: string; avatar_url?: string }) => Promise<void>;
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
          setState(prev => ({ ...prev, loading: false }));
        }
      }
    };

    initAuth();

    // Listen for auth changes
    const { unsubscribe } = authApi.onAuthStateChange(async (event, session) => {
      if (!mounted) return;
      
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        const user = await authApi.getUser();
        setState({ user, session, loading: false, error: null });
      } else if (event === 'SIGNED_OUT') {
        setState({ user: null, session: null, loading: false, error: null });
      }
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string): Promise<boolean> => {
    setState(prev => ({ ...prev, loading: true, error: null }));
    
    const { user, error } = await authApi.signIn({ email, password });
    
    if (error) {
      setState(prev => ({ ...prev, loading: false, error: error.message }));
      return false;
    }
    
    if (user) {
      const session = await authApi.getSession();
      setState({ user, session, loading: false, error: null });
      return true;
    }
    
    setState(prev => ({ ...prev, loading: false }));
    return false;
  }, []);

  const signUp = useCallback(async (email: string, password: string, name?: string): Promise<boolean> => {
    setState(prev => ({ ...prev, loading: true, error: null }));
    
    const { user, error } = await authApi.signUp({ email, password, name });
    
    if (error) {
      setState(prev => ({ ...prev, loading: false, error: error.message }));
      return false;
    }
    
    if (user) {
      const session = await authApi.getSession();
      setState({ user, session, loading: false, error: null });
      return true;
    }
    
    setState(prev => ({ ...prev, loading: false }));
    return false;
  }, []);

  const signOut = useCallback(async () => {
    setState(prev => ({ ...prev, loading: true }));
    await authApi.signOut();
    setState({ user: null, session: null, loading: false, error: null });
  }, []);

  const refreshUser = useCallback(async () => {
    const user = await authApi.getUser();
    setState(prev => ({ ...prev, user }));
  }, []);

  const updateProfile = useCallback(async (updates: { name?: string; avatar_url?: string }) => {
    await authApi.updateProfile(updates);
    await refreshUser();
  }, [refreshUser]);

  const updatePreferences = useCallback(async (updates: Record<string, unknown>) => {
    await authApi.updatePreferences(updates);
    await refreshUser();
  }, [refreshUser]);

  return {
    ...state,
    signIn,
    signUp,
    signOut,
    refreshUser,
    updateProfile,
    updatePreferences,
    isAdmin: state.user?.role === 'admin',
    isMember: state.user?.role === 'member' || state.user?.role === 'admin',
  };
}

/**
 * useRequireAuth Hook
 * Redirect to login if not authenticated
 */
export function useRequireAuth(redirectTo = '/auth/login') {
  const auth = useAuth();
  
  useEffect(() => {
    if (!auth.loading && !auth.user) {
      window.location.href = redirectTo;
    }
  }, [auth.loading, auth.user, redirectTo]);
  
  return auth;
}

/**
 * useRequireRole Hook
 * Require specific role to access
 */
export function useRequireRole(requiredRole: 'admin' | 'member' | 'viewer', redirectTo = '/') {
  const auth = useAuth();
  
  const roleHierarchy = { viewer: 0, member: 1, admin: 2 };
  const hasPermission = auth.user && roleHierarchy[auth.user.role] >= roleHierarchy[requiredRole];
  
  useEffect(() => {
    if (!auth.loading && !hasPermission) {
      window.location.href = redirectTo;
    }
  }, [auth.loading, hasPermission, redirectTo]);
  
  return { ...auth, hasPermission };
}
