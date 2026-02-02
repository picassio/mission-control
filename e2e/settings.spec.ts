/**
 * E2E tests for settings page.
 */

import { test, expect } from "@playwright/test";

test.describe("Settings Page", () => {
  test.describe("Access Control", () => {
    test("should redirect to login when not authenticated", async ({ page }) => {
      await page.goto("/settings");
      
      // Should redirect to login
      await expect(page).toHaveURL(/\/login/);
    });
  });

  test.describe("Tab Navigation", () => {
    test.skip("should display all settings tabs", async ({ page }) => {
      // Requires authentication
      await page.goto("/settings");
      
      await expect(page.getByText("Profile")).toBeVisible();
      await expect(page.getByText("Security")).toBeVisible();
      await expect(page.getByText("Preferences")).toBeVisible();
    });

    test.skip("should switch between tabs", async ({ page }) => {
      await page.goto("/settings");
      
      // Click Security tab
      await page.click('button:has-text("Security")');
      await expect(page.getByText("Change Password")).toBeVisible();
      
      // Click Preferences tab
      await page.click('button:has-text("Preferences")');
      await expect(page.getByText("Appearance")).toBeVisible();
    });
  });

  test.describe("Profile Tab", () => {
    test.skip("should display profile form", async ({ page }) => {
      await page.goto("/settings");
      
      await expect(page.getByText("Profile Information")).toBeVisible();
      await expect(page.getByLabel("Email")).toBeVisible();
      await expect(page.getByLabel("Name")).toBeVisible();
      await expect(page.getByText("Save Changes")).toBeVisible();
    });

    test.skip("should show email as disabled", async ({ page }) => {
      await page.goto("/settings");
      
      const emailInput = page.getByLabel("Email");
      await expect(emailInput).toBeDisabled();
    });

    test.skip("should show 'Email cannot be changed' hint", async ({ page }) => {
      await page.goto("/settings");
      
      await expect(page.getByText("Email cannot be changed")).toBeVisible();
    });
  });

  test.describe("Security Tab", () => {
    test.skip("should display password change form", async ({ page }) => {
      await page.goto("/settings");
      await page.click('button:has-text("Security")');
      
      await expect(page.getByText("Change Password")).toBeVisible();
      await expect(page.getByLabel("Current Password")).toBeVisible();
      await expect(page.getByLabel("New Password")).toBeVisible();
      await expect(page.getByLabel("Confirm New Password")).toBeVisible();
    });

    test.skip("should validate password mismatch", async ({ page }) => {
      await page.goto("/settings");
      await page.click('button:has-text("Security")');
      
      await page.getByLabel("Current Password").fill("currentpass");
      await page.getByLabel("New Password").fill("newpassword123");
      await page.getByLabel("Confirm New Password").fill("differentpassword");
      
      await page.click('button:has-text("Change Password")');
      
      await expect(page.getByText("Passwords do not match")).toBeVisible();
    });

    test.skip("should display active sessions", async ({ page }) => {
      await page.goto("/settings");
      await page.click('button:has-text("Security")');
      
      await expect(page.getByText("Active Sessions")).toBeVisible();
    });

    test.skip("should have logout all devices option", async ({ page }) => {
      await page.goto("/settings");
      await page.click('button:has-text("Security")');
      
      await expect(page.getByText("Sign Out Everywhere")).toBeVisible();
    });
  });

  test.describe("Preferences Tab", () => {
    test.skip("should display theme options", async ({ page }) => {
      await page.goto("/settings");
      await page.click('button:has-text("Preferences")');
      
      await expect(page.getByText("Appearance")).toBeVisible();
      await expect(page.getByText("☀️")).toBeVisible(); // Light theme icon
      await expect(page.getByText("🌙")).toBeVisible(); // Dark theme icon
      await expect(page.getByText("💻")).toBeVisible(); // System theme icon
    });

    test.skip("should allow theme selection", async ({ page }) => {
      await page.goto("/settings");
      await page.click('button:has-text("Preferences")');
      
      // Click dark theme
      await page.click('button:has-text("dark")');
      
      // Should apply dark theme
      await expect(page.locator("html")).toHaveClass(/dark/);
    });

    test.skip("should display notification toggles", async ({ page }) => {
      await page.goto("/settings");
      await page.click('button:has-text("Preferences")');
      
      await expect(page.getByText("Notifications")).toBeVisible();
      await expect(page.getByText("Task assigned to me")).toBeVisible();
      await expect(page.getByText("Task completed")).toBeVisible();
      await expect(page.getByText("Mentions")).toBeVisible();
      await expect(page.getByText("Daily digest")).toBeVisible();
    });

    test.skip("should toggle notification preferences", async ({ page }) => {
      await page.goto("/settings");
      await page.click('button:has-text("Preferences")');
      
      // Find and click a toggle
      const toggle = page.locator('label:has-text("Daily digest")').locator("button");
      await toggle.click();
      
      // Toggle should change state
      await expect(toggle).toHaveClass(/bg-blue-600/);
    });
  });

  test.describe("Navigation", () => {
    test.skip("should have back button", async ({ page }) => {
      await page.goto("/settings");
      
      await expect(page.getByText("← Back")).toBeVisible();
    });

    test.skip("should navigate back to dashboard", async ({ page }) => {
      await page.goto("/settings");
      
      await page.click('text=← Back');
      
      await expect(page).toHaveURL("/");
    });
  });
});

test.describe("Settings Accessibility", () => {
  test.skip("should be keyboard navigable", async ({ page }) => {
    await page.goto("/settings");
    
    // Tab through elements
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    
    // Should be able to activate tabs with Enter
    await page.keyboard.press("Enter");
  });

  test.skip("should have proper focus indicators", async ({ page }) => {
    await page.goto("/settings");
    
    // Focus on a button
    const saveButton = page.getByText("Save Changes");
    await saveButton.focus();
    
    // Should have visible focus ring
    await expect(saveButton).toHaveCSS("outline-style", /.+/);
  });
});
