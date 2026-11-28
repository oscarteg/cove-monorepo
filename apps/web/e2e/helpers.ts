import { readFile } from "node:fs/promises";

import { expect, type Page } from "@playwright/test";

/** Read real console-delivered mail from the test server; never bypass verification. */
export async function verificationLink(email: string) {
  let link: string | undefined;
  await expect
    .poll(async () => {
      const log = await readFile("/tmp/cove-monorepo-saas-e2e.log", "utf8");
      const messages = log.split("To:      ").filter((message) => message.startsWith(`${email}\n`));
      link = messages
        .at(-1)
        ?.match(/http:\/\/localhost:3100\/api\/auth\/verify-email\?[^\s]+/)?.[0];
      return link;
    })
    .toBeTruthy();
  if (!link) throw new Error(`No verification email for ${email}`);
  return link;
}

export async function verifyEmail(page: Page, email: string) {
  await page.goto(await verificationLink(email));
  await expect(page).toHaveURL(/\/app$/);
}

export async function signUp(page: Page, name: string, email: string) {
  await page.goto("/signup");
  await page.getByLabel("Full Name").fill(name);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await page.getByLabel("Confirm Password").fill("password123");
  await page.getByRole("button", { name: "Create Account" }).click();
  await expect(page).toHaveURL(/\/verify-email/);
  await verifyEmail(page, email);
}
