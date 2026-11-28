import { defineConfig, devices } from "@playwright/test";

const APP_URL = "http://localhost:3100";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? "github" : "list",
  use: { trace: "on-first-retry" },
  projects: [{ name: "app", use: { ...devices["Desktop Chrome"], baseURL: APP_URL } }],
  webServer: {
    // A different build origin detects auth clients that bake in deployment URLs.
    command:
      "VITE_BASE_URL=http://build.invalid vp run build && node .output/server/index.mjs 2>&1 | tee /tmp/cove-monorepo-saas-e2e.log",
    url: APP_URL,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      DATABASE_URL:
        process.env.DATABASE_URL ?? "postgres://postgres:password@localhost:5432/tanstarter",
      BETTER_AUTH_SECRET:
        process.env.BETTER_AUTH_SECRET ?? "e2e-secret-not-for-production-min-32-chars",
      VITE_BASE_URL: APP_URL,
      PORT: "3100",
      RESEND_API_KEY: "",
      EMAIL_FROM: "",
      STRIPE_SECRET_KEY: "sk_test_local_webhook_tests_only",
      STRIPE_WEBHOOK_SECRET: "whsec_local_webhook_tests_only",
      STRIPE_PRO_PRICE_ID: "price_local_pro",
    },
  },
});
