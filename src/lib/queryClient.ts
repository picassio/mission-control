/**
 * TanStack Query Client Configuration
 * 
 * Centralized query client with optimized defaults for Mission Control.
 * Based on TimeFlow's proven patterns.
 */

import { QueryClient } from '@tanstack/react-query';

const MAX_RETRY_DELAY = 30_000;

/**
 * Default options tuned for Mission Control's use case:
 * - Dashboard with real-time updates
 * - Multiple components sharing same data
 * - Moderate update frequency from agent activities
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Data considered fresh for 1 minute
      // Prevents refetch on component remount within this window
      staleTime: 60 * 1000,
      
      // Keep unused data in cache for 30 minutes
      // Allows instant display when navigating back
      gcTime: 30 * 60 * 1000,
      
      // Don't refetch on mount if data exists and is fresh
      // Major performance win for tab switches
      refetchOnMount: false,
      
      // Refetch when user returns to the browser tab
      // Ensures data is current after being away
      refetchOnWindowFocus: true,
      
      // Refetch when network reconnects
      // Important for mobile/unstable connections
      refetchOnReconnect: true,
      
      // Retry failed requests twice with exponential backoff
      retry: 2,
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, MAX_RETRY_DELAY),
    },
    mutations: {
      // Don't retry mutations - user should be notified of failure
      retry: false,
    },
  },
});

/**
 * Create a test query client with minimal caching
 * Use in tests to avoid state leaking between tests
 */
export function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
        staleTime: 0,
      },
    },
  });
}
