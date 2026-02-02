/**
 * Integration tests for task management flows.
 * Tests complete task lifecycle including creation, updates, and state transitions.
 */

import { describe, it, expect, beforeEach } from "vitest";

// Types
type TaskStatus = "inbox" | "assigned" | "in_progress" | "review" | "done" | "blocked";
type Priority = "low" | "medium" | "high" | "urgent";

interface Task {
  _id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: Priority;
  assigneeIds: string[];
  creatorId?: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
}

interface Agent {
  _id: string;
  name: string;
  status: "idle" | "active" | "blocked";
  currentTaskId?: string;
}

describe("Task Integration", () => {
  let tasks: Task[] = [];
  let agents: Agent[] = [];
  let taskIdCounter = 1;

  beforeEach(() => {
    tasks = [];
    agents = [
      { _id: "agent_1", name: "Max", status: "idle" },
      { _id: "agent_2", name: "Alex", status: "idle" },
      { _id: "agent_3", name: "Maya", status: "idle" },
    ];
    taskIdCounter = 1;
  });

  // Helper functions
  const createTask = (input: Partial<Task>): Task => {
    const now = Date.now();
    const task: Task = {
      _id: `task_${taskIdCounter++}`,
      title: input.title || "Untitled Task",
      description: input.description || "",
      status: input.status || "inbox",
      priority: input.priority || "medium",
      assigneeIds: input.assigneeIds || [],
      creatorId: input.creatorId,
      tags: input.tags || [],
      createdAt: now,
      updatedAt: now,
    };
    tasks.push(task);
    return task;
  };

  const updateTask = (taskId: string, updates: Partial<Task>): Task | null => {
    const index = tasks.findIndex(t => t._id === taskId);
    if (index === -1) return null;
    
    tasks[index] = {
      ...tasks[index],
      ...updates,
      updatedAt: Date.now(),
    };
    return tasks[index];
  };

  const assignTask = (taskId: string, agentIds: string[]): boolean => {
    const task = tasks.find(t => t._id === taskId);
    if (!task) return false;

    task.assigneeIds = agentIds;
    task.status = agentIds.length > 0 ? "assigned" : "inbox";
    task.updatedAt = Date.now();

    // Update agent status
    agents.forEach(agent => {
      if (agentIds.includes(agent._id)) {
        agent.status = "active";
        agent.currentTaskId = taskId;
      }
    });

    return true;
  };

  describe("Task Creation Flow", () => {
    it("should create task with default values", () => {
      const task = createTask({ title: "Test Task" });

      expect(task._id).toBeDefined();
      expect(task.title).toBe("Test Task");
      expect(task.status).toBe("inbox");
      expect(task.priority).toBe("medium");
      expect(task.assigneeIds).toHaveLength(0);
    });

    it("should create task with all fields", () => {
      const task = createTask({
        title: "Complete Feature",
        description: "Implement the new feature",
        priority: "high",
        tags: ["feature", "frontend"],
        creatorId: "user_123",
      });

      expect(task.title).toBe("Complete Feature");
      expect(task.description).toBe("Implement the new feature");
      expect(task.priority).toBe("high");
      expect(task.tags).toContain("feature");
      expect(task.creatorId).toBe("user_123");
    });

    it("should auto-increment task IDs", () => {
      const task1 = createTask({ title: "Task 1" });
      const task2 = createTask({ title: "Task 2" });
      const task3 = createTask({ title: "Task 3" });

      expect(task1._id).toBe("task_1");
      expect(task2._id).toBe("task_2");
      expect(task3._id).toBe("task_3");
    });
  });

  describe("Task Assignment Flow", () => {
    it("should assign task to single agent", () => {
      const task = createTask({ title: "Single Assignment" });
      const result = assignTask(task._id, ["agent_1"]);

      expect(result).toBe(true);
      
      const updated = tasks.find(t => t._id === task._id);
      expect(updated?.assigneeIds).toContain("agent_1");
      expect(updated?.status).toBe("assigned");
    });

    it("should assign task to multiple agents", () => {
      const task = createTask({ title: "Multi Assignment" });
      assignTask(task._id, ["agent_1", "agent_2"]);

      const updated = tasks.find(t => t._id === task._id);
      expect(updated?.assigneeIds).toHaveLength(2);
      expect(updated?.assigneeIds).toContain("agent_1");
      expect(updated?.assigneeIds).toContain("agent_2");
    });

    it("should update agent status on assignment", () => {
      const task = createTask({ title: "Agent Update Test" });
      assignTask(task._id, ["agent_1"]);

      const agent = agents.find(a => a._id === "agent_1");
      expect(agent?.status).toBe("active");
      expect(agent?.currentTaskId).toBe(task._id);
    });

    it("should move task back to inbox when unassigned", () => {
      const task = createTask({ title: "Unassign Test" });
      assignTask(task._id, ["agent_1"]);
      assignTask(task._id, []); // Unassign

      const updated = tasks.find(t => t._id === task._id);
      expect(updated?.status).toBe("inbox");
      expect(updated?.assigneeIds).toHaveLength(0);
    });
  });

  describe("Task Status Transitions", () => {
    const validTransitions: Record<TaskStatus, TaskStatus[]> = {
      inbox: ["assigned", "blocked"],
      assigned: ["in_progress", "blocked", "inbox"],
      in_progress: ["review", "blocked", "assigned"],
      review: ["done", "in_progress", "blocked"],
      done: ["in_progress"],
      blocked: ["inbox", "assigned", "in_progress"],
    };

    const canTransition = (from: TaskStatus, to: TaskStatus): boolean => {
      return validTransitions[from]?.includes(to) || false;
    };

    it("should allow valid status transitions", () => {
      expect(canTransition("inbox", "assigned")).toBe(true);
      expect(canTransition("assigned", "in_progress")).toBe(true);
      expect(canTransition("in_progress", "review")).toBe(true);
      expect(canTransition("review", "done")).toBe(true);
    });

    it("should block invalid status transitions", () => {
      expect(canTransition("inbox", "done")).toBe(false);
      expect(canTransition("inbox", "review")).toBe(false);
      expect(canTransition("assigned", "done")).toBe(false);
    });

    it("should complete full task lifecycle", () => {
      const task = createTask({ title: "Lifecycle Test" });

      // Inbox -> Assigned
      assignTask(task._id, ["agent_1"]);
      expect(tasks[0].status).toBe("assigned");

      // Assigned -> In Progress
      updateTask(task._id, { status: "in_progress" });
      expect(tasks[0].status).toBe("in_progress");

      // In Progress -> Review
      updateTask(task._id, { status: "review" });
      expect(tasks[0].status).toBe("review");

      // Review -> Done
      updateTask(task._id, { status: "done", completedAt: Date.now() });
      expect(tasks[0].status).toBe("done");
      expect(tasks[0].completedAt).toBeDefined();
    });

    it("should allow blocking and unblocking", () => {
      const task = createTask({ title: "Block Test" });
      assignTask(task._id, ["agent_1"]);
      updateTask(task._id, { status: "in_progress" });

      // Block the task
      updateTask(task._id, { status: "blocked" });
      expect(tasks[0].status).toBe("blocked");

      // Unblock - return to in_progress
      updateTask(task._id, { status: "in_progress" });
      expect(tasks[0].status).toBe("in_progress");
    });

    it("should allow reopening completed tasks", () => {
      const task = createTask({ title: "Reopen Test", status: "done" });

      updateTask(task._id, { status: "in_progress", completedAt: undefined });
      expect(tasks[0].status).toBe("in_progress");
      expect(tasks[0].completedAt).toBeUndefined();
    });
  });

  describe("Kanban Board Integration", () => {
    it("should group tasks by status", () => {
      createTask({ title: "Inbox 1", status: "inbox" });
      createTask({ title: "Inbox 2", status: "inbox" });
      createTask({ title: "In Progress 1", status: "in_progress" });
      createTask({ title: "Done 1", status: "done" });
      createTask({ title: "Done 2", status: "done" });

      const grouped = tasks.reduce((acc, task) => {
        if (!acc[task.status]) acc[task.status] = [];
        acc[task.status].push(task);
        return acc;
      }, {} as Record<TaskStatus, Task[]>);

      expect(grouped.inbox).toHaveLength(2);
      expect(grouped.in_progress).toHaveLength(1);
      expect(grouped.done).toHaveLength(2);
    });

    it("should sort tasks by priority within column", () => {
      createTask({ title: "Low", status: "inbox", priority: "low" });
      createTask({ title: "Urgent", status: "inbox", priority: "urgent" });
      createTask({ title: "Medium", status: "inbox", priority: "medium" });
      createTask({ title: "High", status: "inbox", priority: "high" });

      const priorityOrder: Record<Priority, number> = {
        urgent: 4,
        high: 3,
        medium: 2,
        low: 1,
      };

      const inboxTasks = tasks
        .filter(t => t.status === "inbox")
        .sort((a, b) => priorityOrder[b.priority] - priorityOrder[a.priority]);

      expect(inboxTasks[0].priority).toBe("urgent");
      expect(inboxTasks[1].priority).toBe("high");
      expect(inboxTasks[2].priority).toBe("medium");
      expect(inboxTasks[3].priority).toBe("low");
    });
  });

  describe("Task Filtering", () => {
    beforeEach(() => {
      createTask({ title: "Bug 1", tags: ["bug"], priority: "urgent" });
      createTask({ title: "Feature 1", tags: ["feature"], priority: "high" });
      createTask({ title: "Bug 2", tags: ["bug"], priority: "medium" });
      createTask({ title: "Docs 1", tags: ["docs"], priority: "low" });
    });

    it("should filter by tag", () => {
      const bugTasks = tasks.filter(t => t.tags.includes("bug"));
      expect(bugTasks).toHaveLength(2);
    });

    it("should filter by priority", () => {
      const urgentTasks = tasks.filter(t => t.priority === "urgent");
      expect(urgentTasks).toHaveLength(1);
      expect(urgentTasks[0].title).toBe("Bug 1");
    });

    it("should filter by multiple criteria", () => {
      const urgentBugs = tasks.filter(
        t => t.tags.includes("bug") && t.priority === "urgent"
      );
      expect(urgentBugs).toHaveLength(1);
    });

    it("should search by title", () => {
      const searchTerm = "Bug";
      const results = tasks.filter(t => 
        t.title.toLowerCase().includes(searchTerm.toLowerCase())
      );
      expect(results).toHaveLength(2);
    });
  });

  describe("Task Statistics", () => {
    beforeEach(() => {
      createTask({ status: "inbox" });
      createTask({ status: "inbox" });
      createTask({ status: "assigned" });
      createTask({ status: "in_progress" });
      createTask({ status: "in_progress" });
      createTask({ status: "review" });
      createTask({ status: "done" });
      createTask({ status: "done" });
      createTask({ status: "done" });
      createTask({ status: "blocked" });
    });

    it("should calculate total tasks", () => {
      expect(tasks).toHaveLength(10);
    });

    it("should calculate active tasks", () => {
      const activeTasks = tasks.filter(t => 
        ["assigned", "in_progress", "review"].includes(t.status)
      );
      expect(activeTasks).toHaveLength(4);
    });

    it("should calculate completion rate", () => {
      const done = tasks.filter(t => t.status === "done").length;
      const total = tasks.length;
      const completionRate = Math.round((done / total) * 100);
      expect(completionRate).toBe(30); // 3/10 = 30%
    });

    it("should count blocked tasks", () => {
      const blocked = tasks.filter(t => t.status === "blocked");
      expect(blocked).toHaveLength(1);
    });
  });
});
