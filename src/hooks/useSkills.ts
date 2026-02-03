/**
 * useSkills Hook
 * React hook for skills data using TanStack Query
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { skillKeys } from "../lib/queryKeys";
import { skillsApi } from "../lib/api/skills";
import type { CreateSkillInput, UpdateSkillInput } from "../lib/api/skills";

/**
 * Hook for listing all skills
 */
export function useSkills() {
  const query = useQuery({
    queryKey: skillKeys.list(),
    queryFn: () => skillsApi.list(),
    // Skills change rarely, longer stale time
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  return {
    data: query.data ?? null,
    loading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

/**
 * Hook for listing enabled skills only
 */
export function useEnabledSkills() {
  const query = useQuery({
    queryKey: skillKeys.enabled(),
    queryFn: () => skillsApi.listEnabled(),
    staleTime: 5 * 60 * 1000,
  });

  return {
    data: query.data ?? null,
    loading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

/**
 * Hook for single skill
 */
export function useSkill(id: string | undefined) {
  const query = useQuery({
    queryKey: skillKeys.detail(id!),
    queryFn: () => skillsApi.get(id!),
    enabled: !!id,
  });

  return {
    data: query.data ?? null,
    loading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}

/**
 * Hook for skill mutations
 */
export function useSkillMutations() {
  const queryClient = useQueryClient();

  const create = useMutation({
    mutationFn: (input: CreateSkillInput) => skillsApi.create(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: skillKeys.all });
    },
  });

  const update = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateSkillInput }) =>
      skillsApi.update(id, input),
    onSuccess: (_, { id }) => {
      queryClient.invalidateQueries({ queryKey: skillKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: skillKeys.list() });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => skillsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: skillKeys.all });
    },
  });

  const toggleEnabled = useMutation({
    mutationFn: (id: string) => skillsApi.toggleEnabled(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: skillKeys.all });
    },
  });

  return {
    create: create.mutate,
    createAsync: create.mutateAsync,
    update: update.mutate,
    updateAsync: update.mutateAsync,
    remove: remove.mutate,
    removeAsync: remove.mutateAsync,
    toggleEnabled: toggleEnabled.mutate,
    toggleEnabledAsync: toggleEnabled.mutateAsync,
    loading:
      create.isPending ||
      update.isPending ||
      remove.isPending ||
      toggleEnabled.isPending,
  };
}
