/**
 * Authentication fixtures for E2E tests.
 * Provides helper functions to authenticate test users.
 */

import { test as base, Page, BrowserContext } from "@playwright/test";

// Test user credentials
export const TEST_USERS = {
  admin: {
    email: "admin@mission-control.local",
    password: "Admin123!",
    role: "admin",
  },
  member: {
    email: "member@test.local",
    password: "Member123!",
    role: "member",
  },
  viewer: {
    email: "viewer@test.local",
    password: "Viewer123!",
    role: "viewer",
  },
};

// Storage state paths
const ADMIN_STORAGE = "e2e/.auth/admin.json";
const MEMBER_STORAGE = "e2e/.auth/member.json";
const VIEWER_STORAGE = "e2e/.auth/viewer.json";

/**
 * Login a user via the UI.
 */
export async function loginUser(
  page: Page,
  email: string,
  password: string
): Promise<boolean> {
  await page.goto("/login");
  
  // Fill in credentials
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  
  // Click login
  await page.getByRole("button", { name: /sign in/i }).click();
  
  // Wait for navigation or error
  try {
    await page.waitForURL("/", { timeout: 10000 });
    return true;
  } catch {
    // Check for error message
    const errorVisible = await page.getByText(/invalid|error|failed/i).isVisible();
    return !errorVisible;
  }
}

/**
 * Logout the current user.
 */
export async function logoutUser(page: Page): Promise<void> {
  // Click user menu
  await page.locator('[aria-haspopup="true"]').click();
  
  // Click sign out
  await page.getByText("Sign Out").click();
  
  // Wait for redirect to login
  await page.waitForURL(/\/login/);
}

/**
 * Check if user is authenticated.
 */
export async function isAuthenticated(page: Page): Promise<boolean> {
  // Check for elements that only appear when logged in
  const userMenu = page.locator('[aria-haspopup="true"]');
  return await userMenu.isVisible().catch(() => false);
}

/**
 * Get stored auth state for a role.
 */
export function getStoragePath(role: "admin" | "member" | "viewer"): string {
  switch (role) {
    case "admin":
      return ADMIN_STORAGE;
    case "member":
      return MEMBER_STORAGE;
    case "viewer":
      return VIEWER_STORAGE;
  }
}

// Extend the base test with authentication fixtures
type AuthFixtures = {
  authenticatedPage: Page;
  adminPage: Page;
  memberPage: Page;
  viewerPage: Page;
};

/**
 * Test fixture that provides an authenticated page.
 */
export const test = base.extend<AuthFixtures>({
  // Generic authenticated page (uses admin by default)
  authenticatedPage: async ({ page }, use) => {
    await loginUser(page, TEST_USERS.admin.email, TEST_USERS.admin.password);
    await use(page);
  },
  
  // Admin authenticated page
  adminPage: async ({ page }, use) => {
    await loginUser(page, TEST_USERS.admin.email, TEST_USERS.admin.password);
    await use(page);
  },
  
  // Member authenticated page
  memberPage: async ({ page }, use) => {
    await loginUser(page, TEST_USERS.member.email, TEST_USERS.member.password);
    await use(page);
  },
  
  // Viewer authenticated page
  viewerPage: async ({ page }, use) => {
    await loginUser(page, TEST_USERS.viewer.email, TEST_USERS.viewer.password);
    await use(page);
  },
});

export { expect } from "@playwright/test";
