#!/usr/bin/env bun
/**
 * Check auth state directly
 */

import { chromium } from "playwright";

const URL = process.env.URL || "http://localhost:3000";

async function main() {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  await page.goto(`${URL}/login`, { waitUntil: "networkidle" });

  const state = await page.evaluate(() => {
    const raw = localStorage.getItem("auth-storage");
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  });

  console.log("Auth state in localStorage:");
  console.log(JSON.stringify(state, null, 2));

  await browser.close();
}

main().catch(console.error);
