/**
 * Messages API
 * Task communication and chat
 */

import { supabase } from "../supabase";
import type { Message, Agent } from "../database.types";
import type { RealtimeChannel } from "@supabase/supabase-js";

export interface MessageWithAgent extends Message {
  agent?: Agent | null;
}

export const messagesApi = {
  /**
   * List messages for a task
   */
  async listByTask(taskId: string, limit = 100): Promise<MessageWithAgent[]> {
    const { data, error } = await supabase
      .from("messages")
      .select(
        `
        *,
        agent:agents(*)
      `,
      )
      .eq("task_id", taskId)
      .order("created_at", { ascending: true })
      .limit(limit);

    if (error) throw error;
    return data as MessageWithAgent[];
  },

  /**
   * Get message by ID
   */
  async get(id: string): Promise<MessageWithAgent> {
    const { data, error } = await supabase
      .from("messages")
      .select(
        `
        *,
        agent:agents(*)
      `,
      )
      .eq("id", id)
      .single();

    if (error) throw error;
    return data as MessageWithAgent;
  },

  /**
   * Send message
   */
  async send(message: {
    task_id: string;
    content: string;
    from_agent_id?: string;
    from_user_id?: string;
    mentions?: string[];
    attachments?: string[];
  }): Promise<Message> {
    const { data, error } = await supabase
      .from("messages")
      .insert({
        ...message,
        mentions: message.mentions || [],
        attachments: message.attachments || [],
        is_system_message: false,
      } as never)
      .select()
      .single();

    if (error) throw error;

    // Also create an activity so comments show in Live Feed
    await supabase.from("activities").insert({
      type: "comment",
      task_id: message.task_id,
      agent_id: message.from_agent_id || null,
      user_id: message.from_user_id || null,
      message: message.content,
      metadata: { mentions: message.mentions || [] },
    } as never);

    return data as Message;
  },

  /**
   * Send system message (using service role)
   */
  async sendSystem(taskId: string, content: string): Promise<Message> {
    const { data, error } = await supabase
      .from("messages")
      .insert({
        task_id: taskId,
        content,
        mentions: [],
        attachments: [],
        is_system_message: true,
      } as never)
      .select()
      .single();

    if (error) throw error;

    // Also create an activity for system messages
    await supabase.from("activities").insert({
      type: "comment",
      task_id: taskId,
      message: content,
      metadata: { is_system_message: true },
    } as never);

    return data as Message;
  },

  /**
   * Get recent messages with mentions of agent
   */
  async getMentions(agentId: string, limit = 20): Promise<MessageWithAgent[]> {
    const { data, error } = await supabase
      .from("messages")
      .select(
        `
        *,
        agent:agents(*)
      `,
      )
      .contains("mentions", [agentId])
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) throw error;
    return data as MessageWithAgent[];
  },

  /**
   * Get message count for a task
   */
  async countByTask(taskId: string): Promise<number> {
    const { count, error } = await supabase
      .from("messages")
      .select("*", { count: "exact", head: true })
      .eq("task_id", taskId);

    if (error) throw error;
    return count || 0;
  },

  /**
   * Subscribe to new messages for a task
   */
  subscribeToTask(
    taskId: string,
    callback: (message: MessageWithAgent) => void,
  ): RealtimeChannel {
    return supabase
      .channel(`messages-task-${taskId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `task_id=eq.${taskId}`,
        },
        async (payload) => {
          // Fetch full message with relations
          const message = await this.get(payload.new.id as string);
          callback(message);
        },
      )
      .subscribe();
  },

  /**
   * Subscribe to mentions for an agent
   */
  subscribeToMentions(
    agentId: string,
    callback: (message: MessageWithAgent) => void,
  ): RealtimeChannel {
    return supabase
      .channel(`messages-mentions-${agentId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        async (payload) => {
          const mentions = (payload.new as Message).mentions || [];
          if (mentions.includes(agentId)) {
            const message = await this.get(payload.new.id as string);
            callback(message);
          }
        },
      )
      .subscribe();
  },

  /**
   * Delete message (admin only)
   */
  async delete(id: string): Promise<void> {
    const { error } = await supabase.from("messages").delete().eq("id", id);

    if (error) throw error;
  },

  /**
   * Search messages
   */
  async search(query: string, limit = 50): Promise<MessageWithAgent[]> {
    const { data, error } = await supabase
      .from("messages")
      .select(
        `
        *,
        agent:agents(*)
      `,
      )
      .ilike("content", `%${query}%`)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) throw error;
    return data as MessageWithAgent[];
  },
};
