/**
 * useSupabaseQuery Hook
 * Generic hook for Supabase queries with realtime subscriptions
 */

import { useEffect, useState, useCallback, useRef } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';

interface UseSupabaseQueryOptions<T> {
  queryFn: () => Promise<T>;
  subscribeFn?: (callback: (data: unknown, event?: string) => void) => RealtimeChannel;
  onRealtimeUpdate?: (current: T, newData: unknown, event?: string) => T;
  enabled?: boolean;
}

interface UseSupabaseQueryResult<T> {
  data: T | null;
  loading: boolean;
  error: Error | null;
  refetch: () => Promise<void>;
}

export function useSupabaseQuery<T>({
  queryFn,
  subscribeFn,
  onRealtimeUpdate,
  enabled = true,
}: UseSupabaseQueryOptions<T>): UseSupabaseQueryResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const subscriptionRef = useRef<RealtimeChannel | null>(null);
  
  // Store refs to avoid dependency issues
  const queryFnRef = useRef(queryFn);
  const subscribeFnRef = useRef(subscribeFn);
  const onRealtimeUpdateRef = useRef(onRealtimeUpdate);
  
  // Update refs on each render
  queryFnRef.current = queryFn;
  subscribeFnRef.current = subscribeFn;
  onRealtimeUpdateRef.current = onRealtimeUpdate;

  const refetch = useCallback(async () => {
    if (!enabled) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const result = await queryFnRef.current();
      setData(result);
    } catch (e) {
      setError(e as Error);
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    // Initial fetch
    let cancelled = false;
    
    const doFetch = async () => {
      setLoading(true);
      setError(null);
      
      try {
        const result = await queryFnRef.current();
        if (!cancelled) {
          setData(result);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e as Error);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    
    doFetch();

    // Set up realtime subscription
    if (subscribeFnRef.current && onRealtimeUpdateRef.current) {
      subscriptionRef.current = subscribeFnRef.current((newData, event) => {
        setData(current => {
          // For initial null state, refetch instead of trying to update
          if (current === null) {
            doFetch();
            return current;
          }
          return onRealtimeUpdateRef.current!(current, newData, event);
        });
      });
    }

    return () => {
      cancelled = true;
      if (subscriptionRef.current) {
        subscriptionRef.current.unsubscribe();
        subscriptionRef.current = null;
      }
    };
  }, [enabled]);

  return { data, loading, error, refetch };
}

/**
 * useSupabaseMutation Hook
 * For mutations with loading and error state
 */
interface UseSupabaseMutationOptions<TData, TVariables> {
  mutationFn: (variables: TVariables) => Promise<TData>;
  onSuccess?: (data: TData) => void;
  onError?: (error: Error) => void;
}

interface UseSupabaseMutationResult<TData, TVariables> {
  mutate: (variables: TVariables) => Promise<TData | null>;
  mutateAsync: (variables: TVariables) => Promise<TData>;
  loading: boolean;
  error: Error | null;
  data: TData | null;
  reset: () => void;
}

export function useSupabaseMutation<TData, TVariables>({
  mutationFn,
  onSuccess,
  onError,
}: UseSupabaseMutationOptions<TData, TVariables>): UseSupabaseMutationResult<TData, TVariables> {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [data, setData] = useState<TData | null>(null);

  const reset = useCallback(() => {
    setLoading(false);
    setError(null);
    setData(null);
  }, []);

  const mutateAsync = useCallback(async (variables: TVariables): Promise<TData> => {
    setLoading(true);
    setError(null);
    
    try {
      const result = await mutationFn(variables);
      setData(result);
      onSuccess?.(result);
      return result;
    } catch (e) {
      const err = e as Error;
      setError(err);
      onError?.(err);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [mutationFn, onSuccess, onError]);

  const mutate = useCallback(async (variables: TVariables): Promise<TData | null> => {
    try {
      return await mutateAsync(variables);
    } catch {
      return null;
    }
  }, [mutateAsync]);

  return { mutate, mutateAsync, loading, error, data, reset };
}
