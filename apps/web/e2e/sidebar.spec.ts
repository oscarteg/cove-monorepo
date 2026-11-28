import { expect, test } from "@playwright/test";

import { verifyEmail } from "./helpers";

/**
 * The authed app shell. These menus are Base UI primitives with structural
 * requirements that only fail at runtime — a GroupLabel outside a Group throws
 * when the menu opens, which lint, typecheck and build all pass happily.
 */
test.describe("app shell", () => {
  test.beforeEach(async ({ page }) => {
    const email = `e2e+shell${Date.now()}@example.com`;

    await page.goto("/signup");
    await page.getByLabel("Full Name").fill("E2E Shell");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill("password123");
    await page.getByLabel("Confirm Password").fill("password123");
    await page.getByRole("button", { name: "Create Account" }).click();
    await expect(page).toHaveURL(/\/verify-email/);
    await verifyEmail(page, email);
    await expect(page).toHaveURL(/\/app/);
  });

  test("the sidebar links to real routes, not placeholders", async ({ page }) => {
    // A template that ships dead "#" links makes every clone clean them up.
    const hrefs = await page
      .locator("[data-slot='sidebar'] a")
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")));

    expect(hrefs.length).toBeGreaterThan(0);
    expect(hrefs).not.toContain("#");
  });

  test("the user menu opens and can sign out", async ({ page }) => {
    await page.getByRole("button", { name: /E2E Shell/i }).click();

    await expect(page.getByText("Account")).toBeVisible();

    await page.getByText("Log out").click();
    await expect(page).toHaveURL(/\/login/);
  });

  test("persists the theme and follows system changes", async ({ page }) => {
    await page.getByRole("button", { name: "Toggle theme" }).click();
    await page.getByRole("menuitemcheckbox", { name: "Dark", exact: true }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);

    await page.getByRole("button", { name: "Toggle theme" }).click();
    await page.getByRole("menuitemcheckbox", { name: "System", exact: true }).click();
    await page.emulateMedia({ colorScheme: "light" });
    await expect(page.locator("html")).toHaveClass(/light/);
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveClass(/dark/);
  });

  test("opens navigation at a mobile width", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Toggle Sidebar" }).click();
    await expect(page.getByRole("dialog", { name: "Sidebar" })).toBeVisible();
    await expect(page.getByRole("dialog").getByRole("link", { name: "Notes" })).toBeVisible();
  });

  test("creates, edits, and deletes a note", async ({ page }) => {
    await page.goto("/app/notes");
    await page.getByLabel("Title", { exact: true }).fill("Migration note");
    await page.getByLabel("Body", { exact: true }).fill("Preserved module");
    await page.getByRole("button", { name: "Add note" }).click();
    await page.getByRole("button", { name: "Migration note Preserved module" }).click();
    await page.getByLabel("Edit title").fill("Updated note");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("button", { name: "Updated note Preserved module" })).toBeVisible();
    await page.getByRole("button", { name: "Delete note" }).click();
    await expect(page.getByText("No notes yet. Add your first above.")).toBeVisible();
  });
});
