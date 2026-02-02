/**
 * Supabase Client Configuration
 * 
 * Provides typed Supabase clients for:
 * - Browser-side operations (with anon key)
 * - Server-side operations (with service role key)
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

// Environment variables
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabaseServiceKey = import.meta.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

// Validate required config
if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('Supabase configuration missing. Some features may not work.');
}

/**
 * Public Supabase client for browser-side operations
 * Uses anon key with RLS policies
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
        eventsPerSecond: 10,
      },
    },
  }
);

/**
 * Admin Supabase client for server-side operations
 * Uses service role key, bypasses RLS
 * Only use in trusted server contexts!
 */
export const supabaseAdmin: SupabaseClient<Database> = createClient<Database>(
  supabaseUrl || 'http://localhost:8000',
  supabaseServiceKey || supabaseAnonKey || 'missing-key',
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

// Export types
export type { Database } from './database.types';
