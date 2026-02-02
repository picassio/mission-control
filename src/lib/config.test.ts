import { describe, it, expect } from 'vitest';

describe('Config System', () => {
  // Config key constants
  const CONFIG_KEYS = {
    HEARTBEAT_INTERVAL: 'heartbeat.intervalMinutes',
    HEARTBEAT_STAGGER: 'heartbeat.staggerMinutes',
    HEARTBEAT_TIMEOUT: 'heartbeat.timeoutMinutes',
    UI_ACTIVITY_FEED_LIMIT: 'ui.activityFeedLimit',
    UI_TASK_CARD_TAG_LIMIT: 'ui.taskCardTagLimit',
    TASK_STATUSES: 'task.statuses',
    TASK_PRIORITIES: 'task.priorities',
    AGENT_LEVELS: 'agent.levels',
  };

  // Pure function implementations for testing
  const MS_PER_MINUTE = 60000;
  
  function getHeartbeatTimeoutMs(config: Record<string, unknown>): number {
    const minutes = (config[CONFIG_KEYS.HEARTBEAT_TIMEOUT] as number) || 20;
    return minutes * MS_PER_MINUTE;
  }

  function getActivityFeedLimit(config: Record<string, unknown>): number {
    return (config[CONFIG_KEYS.UI_ACTIVITY_FEED_LIMIT] as number) || 30;
  }

  function getTaskStatuses(config: Record<string, unknown>): string[] {
    return (config[CONFIG_KEYS.TASK_STATUSES] as string[]) || [
      'inbox', 'assigned', 'in_progress', 'review', 'done', 'blocked'
    ];
  }

  function getTaskPriorities(config: Record<string, unknown>): string[] {
    return (config[CONFIG_KEYS.TASK_PRIORITIES] as string[]) || [
      'low', 'medium', 'high', 'urgent'
    ];
  }

  describe('CONFIG_KEYS', () => {
    it('should have all required heartbeat keys', () => {
      expect(CONFIG_KEYS.HEARTBEAT_INTERVAL).toBe('heartbeat.intervalMinutes');
      expect(CONFIG_KEYS.HEARTBEAT_STAGGER).toBe('heartbeat.staggerMinutes');
      expect(CONFIG_KEYS.HEARTBEAT_TIMEOUT).toBe('heartbeat.timeoutMinutes');
    });

    it('should have all required UI keys', () => {
      expect(CONFIG_KEYS.UI_ACTIVITY_FEED_LIMIT).toBe('ui.activityFeedLimit');
      expect(CONFIG_KEYS.UI_TASK_CARD_TAG_LIMIT).toBe('ui.taskCardTagLimit');
    });

    it('should have all required task keys', () => {
      expect(CONFIG_KEYS.TASK_STATUSES).toBe('task.statuses');
      expect(CONFIG_KEYS.TASK_PRIORITIES).toBe('task.priorities');
    });

    it('should have agent level key', () => {
      expect(CONFIG_KEYS.AGENT_LEVELS).toBe('agent.levels');
    });
  });

  describe('getHeartbeatTimeoutMs', () => {
    it('should convert minutes to milliseconds', () => {
      const config = { [CONFIG_KEYS.HEARTBEAT_TIMEOUT]: 20 };
      const result = getHeartbeatTimeoutMs(config);
      
      expect(result).toBe(20 * 60 * 1000);
    });

    it('should use default of 20 minutes if not configured', () => {
      const config = {};
      const result = getHeartbeatTimeoutMs(config);
      
      expect(result).toBe(20 * 60 * 1000);
    });

    it('should handle custom timeout values', () => {
      const config = { [CONFIG_KEYS.HEARTBEAT_TIMEOUT]: 5 };
      const result = getHeartbeatTimeoutMs(config);
      
      expect(result).toBe(5 * 60 * 1000);
    });
  });

  describe('getActivityFeedLimit', () => {
    it('should return configured limit', () => {
      const config = { [CONFIG_KEYS.UI_ACTIVITY_FEED_LIMIT]: 50 };
      const result = getActivityFeedLimit(config);
      
      expect(result).toBe(50);
    });

    it('should use default of 30 if not configured', () => {
      const config = {};
      const result = getActivityFeedLimit(config);
      
      expect(result).toBe(30);
    });
  });

  describe('getTaskStatuses', () => {
    it('should return configured statuses', () => {
      const statuses = ['todo', 'doing', 'done'];
      const config = { [CONFIG_KEYS.TASK_STATUSES]: statuses };
      const result = getTaskStatuses(config);
      
      expect(result).toEqual(statuses);
    });

    it('should return default statuses if not configured', () => {
      const config = {};
      const result = getTaskStatuses(config);
      
      expect(result).toContain('inbox');
      expect(result).toContain('assigned');
      expect(result).toContain('in_progress');
      expect(result).toContain('review');
      expect(result).toContain('done');
      expect(result).toContain('blocked');
    });

    it('should return array type', () => {
      const config = {};
      const result = getTaskStatuses(config);
      
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('getTaskPriorities', () => {
    it('should return configured priorities', () => {
      const priorities = ['p0', 'p1', 'p2'];
      const config = { [CONFIG_KEYS.TASK_PRIORITIES]: priorities };
      const result = getTaskPriorities(config);
      
      expect(result).toEqual(priorities);
    });

    it('should return default priorities if not configured', () => {
      const config = {};
      const result = getTaskPriorities(config);
      
      expect(result).toContain('low');
      expect(result).toContain('medium');
      expect(result).toContain('high');
      expect(result).toContain('urgent');
    });
  });
});
