/**
 * Authentication API
 * Supabase Auth integration
 */

import { supabase } from '../supabase';
import type { User, UserPreferences } from '../database.types';
import type { AuthError, Session, AuthChangeEvent } from '@supabase/supabase-js';

export interface AuthUser extends User {
  preferences?: UserPreferences;
}

export interface SignUpParams {
  email: string;
  password: string;
  name?: string;
}

export interface SignInParams {
  email: string;
  password: string;
}

export const authApi = {
  /**
   * Sign up new user
   */
  async signUp(params: SignUpParams): Promise<{ user: AuthUser | null; error: AuthError | null }> {
    const { data, error } = await supabase.auth.signUp({
      email: params.email,
      password: params.password,
      options: {
        data: { name: params.name }
      }
    });
    
    if (error) return { user: null, error };
    if (!data.user) return { user: null, error: null };
    
    // Poll for profile creation (trigger might be slow)
    // Retry up to 5 times with 200ms delay
    let user: AuthUser | null = null;
    for (let i = 0; i < 5; i++) {
      await new Promise(resolve => setTimeout(resolve, 200));
      user = await this.getUser();
      if (user) break;
    }
    
    return { user, error: null };
  },

  /**
   * Sign in with email/password
   */
  async signIn(params: SignInParams): Promise<{ user: AuthUser | null; error: AuthError | null }> {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: params.email,
      password: params.password,
    });
    
    if (error) return { user: null, error };
    if (!data.user) return { user: null, error: null };
    
    // Update last login
    await supabase
      .from('users')
      .update({ last_login_at: new Date().toISOString() } as never)
      .eq('id', data.user.id);
    
    const user = await this.getUser();
    return { user, error: null };
  },

  /**
   * Sign out
   */
  async signOut(): Promise<{ error: AuthError | null }> {
    const { error } = await supabase.auth.signOut();
    return { error };
  },

  /**
   * Get current session
   */
  async getSession(): Promise<Session | null> {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return data.session;
  },

  /**
   * Get current user with profile
   */
  async getUser(): Promise<AuthUser | null> {
    const { data: { user: authUser } } = await supabase.auth.getUser();
    if (!authUser) return null;

    // Get full profile
    const { data: profile } = await supabase
      .from('users')
      .select('*')
      .eq('id', authUser.id)
      .single();

    if (!profile) return null;

    // Get preferences
    const { data: preferences } = await supabase
      .from('user_preferences')
      .select('*')
      .eq('user_id', authUser.id)
      .single();

    return { 
      ...(profile as User), 
      preferences: preferences ? (preferences as UserPreferences) : undefined 
    };
  },

  /**
   * Update user profile
   */
  async updateProfile(updates: Partial<Pick<User, 'name' | 'avatar_url'>>): Promise<User | null> {
    const { data: { user: authUser } } = await supabase.auth.getUser();
    if (!authUser) return null;
    
    const { data, error } = await supabase
      .from('users')
      .update(updates as never)
      .eq('id', authUser.id)
      .select()
      .single();
    
    if (error) throw error;
    return data as User;
  },

  /**
   * Update user preferences
   */
  async updatePreferences(updates: Partial<UserPreferences>): Promise<UserPreferences | null> {
    const { data: { user: authUser } } = await supabase.auth.getUser();
    if (!authUser) return null;
    
    const { data, error } = await supabase
      .from('user_preferences')
      .update(updates as never)
      .eq('user_id', authUser.id)
      .select()
      .single();
    
    if (error) throw error;
    return data as UserPreferences;
  },

  /**
   * Change password
   */
  async changePassword(newPassword: string): Promise<{ error: AuthError | null }> {
    const { error } = await supabase.auth.updateUser({
      password: newPassword
    });
    return { error };
  },

  /**
   * Request password reset
   */
  async resetPassword(email: string): Promise<{ error: AuthError | null }> {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    });
    return { error };
  },

  /**
   * Refresh session
   */
  async refreshSession(): Promise<Session | null> {
    const { data: { session } } = await supabase.auth.refreshSession();
    return session;
  },

  /**
   * Check if user is admin
   */
  async isAdmin(): Promise<boolean> {
    const user = await this.getUser();
    return user?.role === 'admin';
  },

  /**
   * Check if user can perform action based on role
   */
  async canPerform(requiredRole: 'viewer' | 'member' | 'admin'): Promise<boolean> {
    const user = await this.getUser();
    if (!user) return false;
    
    const roleHierarchy = { viewer: 0, member: 1, admin: 2 };
    return roleHierarchy[user.role] >= roleHierarchy[requiredRole];
  },

  /**
   * Listen for auth state changes
   */
  onAuthStateChange(
    callback: (event: AuthChangeEvent, session: Session | null) => void
  ): { unsubscribe: () => void } {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(callback);
    return { unsubscribe: () => subscription.unsubscribe() };
  },

  /**
   * Verify email (after clicking link)
   */
  async verifyEmail(token: string): Promise<{ error: AuthError | null }> {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: token,
      type: 'email',
    });
    return { error };
  }
};
