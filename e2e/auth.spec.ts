/**
 * E2E tests for authentication flows.
 */

import { test, expect } from "@playwright/test";

test.describe("Authentication", () => {
  test.describe("Login Page", () => {
    test("should display login form", async ({ page }) => {
      await page.goto("/login");
      
      await expect(page.getByText("MISSION CONTROL")).toBeVisible();
      await expect(page.getByText("Sign in to your account")).toBeVisible();
      await expect(page.getByLabel("Email")).toBeVisible();
      await expect(page.getByLabel("Password")).toBeVisible();
      await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
    });

    test("should show error for invalid credentials", async ({ page }) => {
      await page.goto("/login");
      
      await page.getByLabel("Email").fill("invalid@example.com");
      await page.getByLabel("Password").fill("wrongpassword");
      await page.getByRole("button", { name: /sign in/i }).click();
      
      // Should show error message
      await expect(page.getByText(/invalid|error|failed/i)).toBeVisible();
    });

    test("should navigate to register page", async ({ page }) => {
      await page.goto("/login");
      
      await page.getByText("Create one").click();
      
      await expect(page).toHaveURL(/\/register/);
      await expect(page.getByText("Create your account")).toBeVisible();
    });

    test("should toggle password visibility", async ({ page }) => {
      await page.goto("/login");
      
      const passwordInput = page.getByLabel("Password");
      await passwordInput.fill("testpassword");
      
      // Initially password should be hidden
      await expect(passwordInput).toHaveAttribute("type", "password");
      
      // Click toggle button
      await page.getByRole("button", { name: /👁️|🙈/ }).click();
      
      // Password should be visible
      await expect(passwordInput).toHaveAttribute("type", "text");
    });
  });

  test.describe("Register Page", () => {
    test("should display registration form", async ({ page }) => {
      await page.goto("/register");
      
      await expect(page.getByText("MISSION CONTROL")).toBeVisible();
      await expect(page.getByText("Create your account")).toBeVisible();
      await expect(page.getByLabel("Name")).toBeVisible();
      await expect(page.getByLabel("Email")).toBeVisible();
      await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
      await expect(page.getByLabel("Confirm Password")).toBeVisible();
    });

    test("should show error for mismatched passwords", async ({ page }) => {
      await page.goto("/register");
      
      await page.getByLabel("Email").fill("test@example.com");
      await page.getByLabel("Password", { exact: true }).fill("password123");
      await page.getByLabel("Confirm Password").fill("different123");
      await page.getByRole("button", { name: /create account/i }).click();
      
      await expect(page.getByText(/passwords do not match/i)).toBeVisible();
    });

    test("should show error for short password", async ({ page }) => {
      await page.goto("/register");
      
      await page.getByLabel("Email").fill("test@example.com");
      await page.getByLabel("Password", { exact: true }).fill("short");
      await page.getByLabel("Confirm Password").fill("short");
      await page.getByRole("button", { name: /create account/i }).click();
      
      await expect(page.getByText(/at least 8 characters/i)).toBeVisible();
    });

    test("should navigate to login page", async ({ page }) => {
      await page.goto("/register");
      
      await page.getByText("Sign in").click();
      
      await expect(page).toHaveURL(/\/login/);
    });
  });

  test.describe("Protected Routes", () => {
    test("should redirect to login when not authenticated", async ({ page }) => {
      await page.goto("/");
      
      // Should redirect to login
      await expect(page).toHaveURL(/\/login/);
    });

    test("should redirect to login for admin routes when not authenticated", async ({ page }) => {
      await page.goto("/admin");
      
      // Should redirect to login
      await expect(page).toHaveURL(/\/login/);
    });
  });
});

test.describe("Authenticated User", () => {
  // This test requires a valid session
  test.skip("should access dashboard after login", async ({ page }) => {
    await page.goto("/login");
    
    // Login with valid credentials (requires seed data)
    await page.getByLabel("Email").fill("admin@mission-control.local");
    await page.getByLabel("Password").fill("Admin123!");
    await page.getByRole("button", { name: /sign in/i }).click();
    
    // Should redirect to dashboard
    await expect(page).toHaveURL("/");
    await expect(page.getByText("MISSION CONTROL")).toBeVisible();
  });
});
