import { defineConfig, devices } from "@playwright/test";

const MARKETING_URL = "http://localhost:4321";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? "github" : "list",
  use: { trace: "on-first-retry" },
  projects: [{ name: "marketing", use: { ...devices["Desktop Chrome"], baseURL: MARKETING_URL } }],
  webServer: {
    command: "vp run build && vp run preview",
    url: MARKETING_URL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
