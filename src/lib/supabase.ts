/**
 * Supabase Client Configuration
 * 
 * Provides typed Supabase client for browser-side operations.
 * Uses anon key with RLS policies for security.
 * 
 * NOTE: Service role key should NEVER be used in frontend code.
 * All admin operations should go through a secure backend API.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

// Environment variables - only anon key is safe for frontend
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Validate required config - fail loudly in development
if (!supabaseUrl || !supabaseAnonKey) {
  const errorMsg = 'Supabase configuration missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY';
  if (import.meta.env.DEV) {
    console.error('❌ ' + errorMsg);
  }
  // Don't throw to allow the app to show a proper error page
}

/**
 * Public Supabase client for browser-side operations
 * Uses anon key with RLS policies - this is the ONLY client for frontend
 */
export const supabase: SupabaseClient<Database> = createClient<Database>(
  supabaseUrl || 'http://localhost:8000',
  supabaseAnonKey || 'missing-anon-key',
  {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
    realtime: {
      params: {
        eventsPerSecond: 20, // Increased for multi-agent system
      },
    },
  }
);

// Export types
export type { Database } from './database.types';
