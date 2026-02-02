/**
 * Task fixtures for E2E tests.
 * Provides helper functions to create and manage test tasks.
 */

import { Page } from "@playwright/test";

// Test task templates
export const TEST_TASKS = {
  simple: {
    title: "Test Task",
    description: "A simple test task",
    priority: "medium" as const,
  },
  urgent: {
    title: "Urgent Bug Fix",
    description: "Critical production issue",
    priority: "urgent" as const,
    tags: ["bug", "production"],
  },
  feature: {
    title: "New Feature Request",
    description: "Add a new feature to the dashboard",
    priority: "high" as const,
    tags: ["feature", "frontend"],
  },
  documentation: {
    title: "Update Documentation",
    description: "Update the API documentation",
    priority: "low" as const,
    tags: ["docs"],
  },
};

export interface TaskInput {
  title: string;
  description?: string;
  priority?: "low" | "medium" | "high" | "urgent";
  tags?: string[];
  assignees?: string[];
}

/**
 * Create a task via the UI.
 */
export async function createTask(page: Page, task: TaskInput): Promise<void> {
  // Open create task modal
  await page.click('button:has-text("New Task")');
  
  // Wait for modal
  await page.waitForSelector('text=Create New Task');
  
  // Fill in title
  await page.getByLabel("Title").fill(task.title);
  
  // Fill in description if provided
  if (task.description) {
    await page.getByLabel("Description").fill(task.description);
  }
  
  // Select priority if provided
  if (task.priority) {
    await page.click(`button:has-text("${task.priority}")`);
  }
  
  // Add tags if provided
  if (task.tags && task.tags.length > 0) {
    await page.getByPlaceholder("bug, feature").fill(task.tags.join(", "));
  }
  
  // Submit
  await page.click('button:has-text("Create Task")');
  
  // Wait for modal to close
  await page.waitForSelector('text=Create New Task', { state: "hidden" });
}

/**
 * Find a task card by title.
 */
export async function findTaskCard(page: Page, title: string) {
  return page.locator(`.task-card:has-text("${title}")`);
}

/**
 * Open task detail by title.
 */
export async function openTaskDetail(page: Page, title: string): Promise<void> {
  const card = await findTaskCard(page, title);
  await card.click();
  
  // Wait for detail panel/modal
  await page.waitForSelector('[role="dialog"]');
}

/**
 * Close task detail.
 */
export async function closeTaskDetail(page: Page): Promise<void> {
  await page.click('button:has-text("✕")');
  await page.waitForSelector('[role="dialog"]', { state: "hidden" });
}

/**
 * Change task status via drag or UI.
 */
export async function changeTaskStatus(
  page: Page,
  taskTitle: string,
  newStatus: string
): Promise<void> {
  // Open task detail
  await openTaskDetail(page, taskTitle);
  
  // Find and click status dropdown/selector
  const statusSelector = page.getByLabel("Status");
  if (await statusSelector.isVisible()) {
    await statusSelector.selectOption(newStatus);
  }
  
  // Close detail
  await closeTaskDetail(page);
}

/**
 * Add a comment to a task.
 */
export async function addTaskComment(
  page: Page,
  taskTitle: string,
  comment: string
): Promise<void> {
  // Open task detail
  await openTaskDetail(page, taskTitle);
  
  // Find comment input
  const commentInput = page.getByPlaceholder(/comment|message/i);
  await commentInput.fill(comment);
  
  // Submit comment
  await page.click('button:has-text("Send")');
  
  // Wait for comment to appear
  await page.waitForSelector(`text=${comment}`);
  
  // Close detail
  await closeTaskDetail(page);
}

/**
 * Get task count in a specific column.
 */
export async function getColumnTaskCount(
  page: Page,
  columnName: string
): Promise<number> {
  const column = page.locator(`text=${columnName}`).locator("..").locator("..");
  const badge = column.locator(".rounded-full");
  const countText = await badge.textContent();
  return parseInt(countText || "0", 10);
}

/**
 * Delete a task (if permitted).
 */
export async function deleteTask(page: Page, taskTitle: string): Promise<void> {
  await openTaskDetail(page, taskTitle);
  
  // Look for delete button
  const deleteButton = page.getByRole("button", { name: /delete/i });
  if (await deleteButton.isVisible()) {
    await deleteButton.click();
    
    // Confirm deletion
    await page.click('button:has-text("Confirm")');
    
    // Wait for task to be removed
    await page.waitForSelector(`text=${taskTitle}`, { state: "hidden" });
  }
}
