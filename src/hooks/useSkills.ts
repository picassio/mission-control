/**
 * useSkills Hook
 * React hook for skills data with realtime updates
 */

import { useSupabaseQuery, useSupabaseMutation } from "./useSupabaseQuery";
import { skillsApi } from "../lib/api/skills";
import type { Skill } from "../lib/database.types";
import type { CreateSkillInput, UpdateSkillInput } from "../lib/api/skills";

/**
 * Hook for listing all skills
 */
export function useSkills() {
  return useSupabaseQuery({
    queryFn: () => skillsApi.list(),
    subscribeFn: skillsApi.subscribeToChanges,
    onRealtimeUpdate: (current: Skill[], newSkill: unknown) => {
      const skill = newSkill as Skill;
      const idx = current.findIndex((s) => s.id === skill.id);
      if (idx >= 0) {
        const updated = [...current];
        updated[idx] = skill;
        return updated;
      }
      return [...current, skill];
    },
  });
}

/**
 * Hook for listing enabled skills only
 */
export function useEnabledSkills() {
  return useSupabaseQuery({
    queryFn: () => skillsApi.listEnabled(),
    subscribeFn: skillsApi.subscribeToChanges,
    onRealtimeUpdate: (current: Skill[], newSkill: unknown) => {
      const skill = newSkill as Skill;
      if (skill.enabled) {
        const idx = current.findIndex((s) => s.id === skill.id);
        if (idx >= 0) {
          const updated = [...current];
          updated[idx] = skill;
          return updated;
        }
        return [...current, skill];
      }
      // Remove if no longer enabled
      return current.filter((s) => s.id !== skill.id);
    },
  });
}

/**
 * Hook for single skill
 */
export function useSkill(id: string | undefined) {
  return useSupabaseQuery({
    queryFn: () => (id ? skillsApi.get(id) : Promise.resolve(null)),
    enabled: !!id,
  });
}

/**
 * Hook for skill mutations
 */
export function useSkillMutations() {
  const create = useSupabaseMutation({
    mutationFn: (input: CreateSkillInput) => skillsApi.create(input),
  });

  const update = useSupabaseMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateSkillInput }) =>
      skillsApi.update(id, input),
  });

  const remove = useSupabaseMutation({
    mutationFn: (id: string) => skillsApi.delete(id),
  });

  const toggleEnabled = useSupabaseMutation({
    mutationFn: (id: string) => skillsApi.toggleEnabled(id),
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
      create.loading ||
      update.loading ||
      remove.loading ||
      toggleEnabled.loading,
  };
}
