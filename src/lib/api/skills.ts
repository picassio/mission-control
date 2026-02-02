/**
 * Skills API
 * CRUD operations for managing skills
 */

import { supabase } from "../supabase";
import type { Skill, Json } from "../database.types";

export interface CreateSkillInput {
  name: string;
  description?: string;
  emoji?: string;
  skill_path?: string;
  requires?: Json;
  enabled?: boolean;
}

export interface UpdateSkillInput {
  name?: string;
  description?: string;
  emoji?: string;
  skill_path?: string;
  requires?: Json;
  enabled?: boolean;
}

export const skillsApi = {
  /**
   * List all skills
   */
  async list(): Promise<Skill[]> {
    const { data, error } = await supabase
      .from("skills")
      .select("*")
      .order("name");

    if (error) throw error;
    return data || [];
  },

  /**
   * List enabled skills only
   */
  async listEnabled(): Promise<Skill[]> {
    const { data, error } = await supabase
      .from("skills")
      .select("*")
      .eq("enabled", true)
      .order("name");

    if (error) throw error;
    return data || [];
  },

  /**
   * Get a single skill by ID
   */
  async get(id: string): Promise<Skill | null> {
    const { data, error } = await supabase
      .from("skills")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      if (error.code === "PGRST116") return null;
      throw error;
    }
    return data;
  },

  /**
   * Get a skill by name
   */
  async getByName(name: string): Promise<Skill | null> {
    const { data, error } = await supabase
      .from("skills")
      .select("*")
      .eq("name", name)
      .single();

    if (error) {
      if (error.code === "PGRST116") return null;
      throw error;
    }
    return data;
  },

  /**
   * Create a new skill
   */
  async create(input: CreateSkillInput): Promise<Skill> {
    const { data, error } = await supabase
      .from("skills")
      .insert({
        name: input.name,
        description: input.description || null,
        emoji: input.emoji || "🔧",
        skill_path: input.skill_path || null,
        requires: input.requires || {},
        enabled: input.enabled ?? true,
        is_system: false,
      } as never)
      .select()
      .single();

    if (error) throw error;
    return data as Skill;
  },

  /**
   * Update a skill
   */
  async update(id: string, input: UpdateSkillInput): Promise<Skill> {
    const { data, error } = await supabase
      .from("skills")
      .update({
        ...input,
        updated_at: new Date().toISOString(),
      } as never)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;
    return data as Skill;
  },

  /**
   * Delete a skill (only non-system skills)
   */
  async delete(id: string): Promise<void> {
    // First check if it's a system skill
    const skill = await this.get(id);
    if (skill?.is_system) {
      throw new Error("Cannot delete system skills");
    }

    const { error } = await supabase.from("skills").delete().eq("id", id);

    if (error) throw error;
  },

  /**
   * Toggle skill enabled status
   */
  async toggleEnabled(id: string): Promise<Skill> {
    const skill = await this.get(id);
    if (!skill) throw new Error("Skill not found");

    return this.update(id, { enabled: !skill.enabled });
  },

  /**
   * Subscribe to skill changes
   */
  subscribeToChanges(
    callback: (skill: Skill, event: string) => void,
  ): ReturnType<typeof supabase.channel> {
    return supabase
      .channel("skills-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "skills" },
        (payload) => {
          callback(payload.new as Skill, payload.eventType);
        },
      )
      .subscribe();
  },
};
