/**
 * E2E tests for navigation and routing.
 */

import { test, expect } from "@playwright/test";

test.describe("Navigation", () => {
  test.describe("Public Pages", () => {
    test("should load login page", async ({ page }) => {
      await page.goto("/login");
      await expect(page).toHaveTitle(/Mission Control/i);
    });

    test("should load register page", async ({ page }) => {
      await page.goto("/register");
      await expect(page.getByText("Create your account")).toBeVisible();
    });
  });

  test.describe("404 Handling", () => {
    test("should redirect unknown routes to home", async ({ page }) => {
      await page.goto("/unknown-page-123");
      
      // Should redirect to login (since not authenticated)
      await expect(page).toHaveURL(/\/(login)?$/);
    });
  });
});

test.describe("Responsive Design", () => {
  test.describe("Mobile View", () => {
    test.use({ viewport: { width: 375, height: 667 } });

    test("login page should be responsive", async ({ page }) => {
      await page.goto("/login");
      
      // Form should be visible and usable
      await expect(page.getByLabel("Email")).toBeVisible();
      await expect(page.getByLabel("Password")).toBeVisible();
      await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
    });

    test("register page should be responsive", async ({ page }) => {
      await page.goto("/register");
      
      // Form should be visible and usable
      await expect(page.getByLabel("Email")).toBeVisible();
      await expect(page.getByRole("button", { name: /create account/i })).toBeVisible();
    });
  });

  test.describe("Tablet View", () => {
    test.use({ viewport: { width: 768, height: 1024 } });

    test("login page should work on tablet", async ({ page }) => {
      await page.goto("/login");
      
      await expect(page.getByText("MISSION CONTROL")).toBeVisible();
      await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
    });
  });

  test.describe("Desktop View", () => {
    test.use({ viewport: { width: 1280, height: 720 } });

    test("login page should work on desktop", async ({ page }) => {
      await page.goto("/login");
      
      await expect(page.getByText("MISSION CONTROL")).toBeVisible();
      await expect(page.getByText("AI Agent Team Coordination System")).toBeVisible();
    });
  });
});

test.describe("Accessibility", () => {
  test("login form should be keyboard accessible", async ({ page }) => {
    await page.goto("/login");
    
    // Tab to email field
    await page.keyboard.press("Tab");
    const emailInput = page.getByLabel("Email");
    await expect(emailInput).toBeFocused();
    
    // Type email
    await emailInput.fill("test@example.com");
    
    // Tab to password field
    await page.keyboard.press("Tab");
    const passwordInput = page.getByLabel("Password");
    await expect(passwordInput).toBeFocused();
    
    // Type password
    await passwordInput.fill("testpassword");
    
    // Tab to toggle button, then to submit
    await page.keyboard.press("Tab"); // Toggle button
    await page.keyboard.press("Tab"); // Submit button
    
    const submitButton = page.getByRole("button", { name: /sign in/i });
    await expect(submitButton).toBeFocused();
  });

  test("forms should have proper labels", async ({ page }) => {
    await page.goto("/login");
    
    // Check that inputs have associated labels
    const emailInput = page.getByLabel("Email");
    await expect(emailInput).toBeVisible();
    
    const passwordInput = page.getByLabel("Password");
    await expect(passwordInput).toBeVisible();
  });
});
