import { createHmac, randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";
import * as v from "valibot";

import { signUp } from "./helpers";

const origin = "http://localhost:3100";
const databaseUrl =
  process.env.DATABASE_URL ?? "postgres://postgres:password@localhost:5432/tanstarter";
const Id = v.object({ id: v.string() });

function authPost(page: Page, path: string, data: Record<string, unknown>) {
  return page.request.post(`/api/auth/${path}`, { data, headers: { origin } });
}

test("organization permissions, invitations, signed billing events, and paid exports", async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(120_000);
  const suffix = randomUUID();
  const memberEmail = `member-${suffix}@example.test`;
  const outsiderEmail = `outsider-${suffix}@example.test`;
  const memberContext = await browser.newContext({ baseURL: origin });
  const outsiderContext = await browser.newContext({ baseURL: origin });
  const memberPage = await memberContext.newPage();
  const outsiderPage = await outsiderContext.newPage();
  const sql = postgres(databaseUrl);
  try {
    await signUp(page, "Organization Owner", `owner-${suffix}@example.test`);
    await signUp(memberPage, "Organization Member", memberEmail);
    await signUp(outsiderPage, "Outside User", outsiderEmail);
    await page.goto("/app/organization");
    await page.getByLabel("Organization name", { exact: true }).fill("Verification Workspace");
    await page.getByLabel("Organization slug").fill(`workspace-${suffix}`);
    await page.getByRole("button", { name: "Create organization", exact: true }).click();
    await expect(page.getByLabel("Teammate email")).toBeVisible();
    const organizations = await page.request.get("/api/auth/organization/list");
    const organization = v.parse(v.array(Id), await organizations.json())[0];
    if (!organization) throw new Error("Organization was not created.");
    await page.getByLabel("Teammate email").fill(memberEmail);
    await page.getByRole("button", { name: "Send invitation", exact: true }).click();
    await expect(page.getByText(`${memberEmail} (member)`, { exact: true })).toBeVisible();
    const full = await page.request.get(
      `/api/auth/organization/get-full-organization?organizationId=${organization.id}`,
    );
    const invitation = v.parse(v.object({ invitations: v.array(Id) }), await full.json())
      .invitations[0];
    if (!invitation) throw new Error("Invitation was not created.");

    const wrongRecipient = await authPost(outsiderPage, "organization/accept-invitation", {
      invitationId: invitation.id,
    });
    expect(wrongRecipient.ok()).toBe(false);
    await memberPage.goto(`/invite/${invitation.id}`);
    await expect(memberPage.getByText("Verification Workspace", { exact: true })).toBeVisible();
    await memberPage.screenshot({
      path: "/tmp/template-saas-invitation-desktop.png",
      fullPage: true,
    });
    await memberPage.setViewportSize({ width: 390, height: 844 });
    await memberPage.screenshot({
      path: "/tmp/template-saas-invitation-mobile.png",
      fullPage: true,
    });
    await memberPage.setViewportSize({ width: 1280, height: 720 });
    await memberPage.getByRole("button", { name: "Accept invitation", exact: true }).click();
    await expect(memberPage.getByText("Invitation accepted.", { exact: true })).toBeVisible();
    await memberPage.getByRole("link", { name: "Open organizations" }).click();
    await expect(memberPage.getByLabel("Teammate email")).toHaveCount(0);
    const forbiddenInvite = await authPost(memberPage, "organization/invite-member", {
      email: outsiderEmail,
      role: "admin",
      organizationId: organization.id,
    });
    expect(forbiddenInvite.status()).toBe(403);
    const forbiddenBilling = await authPost(memberPage, "subscription/upgrade", {
      referenceId: organization.id,
      customerType: "organization",
      plan: "pro",
      successUrl: "/app/billing",
      cancelUrl: "/app/billing",
    });
    expect(forbiddenBilling.status()).toBe(401);
    const personalBilling = await authPost(memberPage, "subscription/upgrade", {
      customerType: "user",
      plan: "pro",
      successUrl: "/app/billing",
      cancelUrl: "/app/billing",
    });
    expect(personalBilling.status()).toBe(403);
    const outsideDetails = await outsiderPage.request.get(
      `/api/auth/organization/get-full-organization?organizationId=${organization.id}`,
    );
    expect(outsideDetails.ok()).toBe(false);

    await page.reload();
    await page.getByLabel(`Role for ${memberEmail}`).selectOption("admin");
    await expect(page.getByLabel(`Role for ${memberEmail}`)).toHaveValue("admin");
    await memberPage.reload();
    await expect(memberPage.getByLabel("Teammate email")).toBeVisible();
    await page.getByLabel("Teammate email").fill(outsiderEmail);
    await page.getByRole("button", { name: "Send invitation", exact: true }).click();
    const invitationRow = page
      .getByRole("listitem")
      .filter({ hasText: `${outsiderEmail} (member)` });
    await expect(invitationRow).toBeVisible();
    const pendingInvitations = await page.request.get(
      `/api/auth/organization/list-invitations?organizationId=${organization.id}`,
    );
    const pendingInvitation = (await pendingInvitations.json()).find(
      (item: { email: string }) => item.email === outsiderEmail,
    );
    await invitationRow.getByRole("button", { name: "Revoke" }).click();
    await expect(invitationRow).toHaveCount(0);
    const revokedAcceptance = await authPost(outsiderPage, "organization/accept-invitation", {
      invitationId: pendingInvitation.id,
    });
    expect(revokedAcceptance.ok()).toBe(false);

    await page.goto("/app/billing");
    await expect(page.getByText("Free", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Export members" })).toBeDisabled();
    const customer = `cus_${suffix}`;
    const stripeSubscription = `sub_${suffix}`;
    await sql`update organization set stripe_customer_id = ${customer} where id = ${organization.id}`;
    const now = Math.floor(Date.now() / 1000);
    const webhook = async (type: string, status: string, signatureValid = true) => {
      const body = JSON.stringify({
        id: `evt_${randomUUID()}`,
        object: "event",
        type,
        created: now,
        data: {
          object: {
            id: stripeSubscription,
            object: "subscription",
            customer,
            status,
            metadata: {},
            cancel_at_period_end: false,
            items: {
              data: [
                {
                  id: "si_local",
                  quantity: 1,
                  current_period_start: now,
                  current_period_end: now + 86400,
                  price: { id: "price_local_pro", recurring: { interval: "month" } },
                },
              ],
            },
          },
        },
      });
      const signature = createHmac(
        "sha256",
        signatureValid ? "whsec_local_webhook_tests_only" : "invalid",
      )
        .update(`${now}.${body}`)
        .digest("hex");
      return request.post("/api/auth/stripe/webhook", {
        data: body,
        headers: {
          "content-type": "application/json",
          "stripe-signature": `t=${now},v1=${signature}`,
        },
      });
    };
    expect((await webhook("customer.subscription.created", "active", false)).status()).toBe(400);
    expect((await webhook("customer.subscription.created", "active")).ok()).toBe(true);
    expect((await webhook("customer.subscription.created", "active")).ok()).toBe(true);
    const [count] = await sql<
      { count: number }[]
    >`select count(*)::int as count from subscription where reference_id = ${organization.id}`;
    expect(count?.count).toBe(1);
    await page.getByRole("button", { name: "Refresh subscription" }).click();
    await expect(page.getByText("Pro", { exact: true })).toBeVisible();
    const exportRequestPromise = page.waitForRequest(
      (request) => request.method() === "POST" && request.url().includes("_serverFn"),
    );
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export members" }).click();
    const exportRequest = await exportRequestPromise;
    expect((await downloadPromise).suggestedFilename()).toBe("members.json");
    const outsiderExport = await outsiderPage.request.post(exportRequest.url(), {
      data: exportRequest.postData() ?? "",
      headers: { "content-type": "application/json", origin },
    });
    expect(outsiderExport.ok()).toBe(false);

    expect((await webhook("customer.subscription.updated", "past_due")).ok()).toBe(true);
    await page.getByRole("button", { name: "Refresh subscription" }).click();
    await expect(page.getByText("Free", { exact: true })).toBeVisible();
    const unpaidExport = await page.request.post(exportRequest.url(), {
      data: exportRequest.postData() ?? "",
      headers: { "content-type": "application/json", origin },
    });
    expect(unpaidExport.ok()).toBe(false);
    expect((await webhook("customer.subscription.updated", "active")).ok()).toBe(true);
    expect((await webhook("customer.subscription.deleted", "canceled")).ok()).toBe(true);
    await page.getByRole("button", { name: "Refresh subscription" }).click();
    await expect(page.getByText("Free", { exact: true })).toBeVisible();
    await page.screenshot({ path: "/tmp/template-saas-billing-desktop.png", fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: "/tmp/template-saas-billing-mobile.png", fullPage: true });
    await page.goto("/app/organization");
    await page.screenshot({ path: "/tmp/template-saas-organization-mobile.png", fullPage: true });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.screenshot({ path: "/tmp/template-saas-organization-desktop.png", fullPage: true });
    await page.getByRole("button", { name: `Remove ${memberEmail}` }).click();
    await memberPage.reload();
    await expect(memberPage.getByText("No organizations yet.", { exact: false })).toBeVisible();
  } finally {
    await sql.end();
    await memberContext.close();
    await outsiderContext.close();
  }
});

test("catalog interactions and responsive themes", async ({ page }) => {
  await signUp(page, "Catalog User", `catalog-${randomUUID()}@example.test`);
  await page.goto("/app/components");
  await page.getByLabel("Project name").fill("My SaaS");
  await page.getByRole("button", { name: "Save example" }).click();
  await expect(page.getByRole("status").filter({ hasText: 'Saved "My SaaS"' })).toBeVisible();
  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect(page.getByRole("dialog", { name: "A focused decision" })).toBeVisible();
  await page.getByRole("button", { name: "Close example" }).click();
  await page.getByRole("button", { name: "Error", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("could not be loaded");
  await page.getByRole("button", { name: "Retry example" }).click();
  await expect(page.getByRole("heading", { name: "No projects yet" })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: "/tmp/template-saas-catalog-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Toggle theme" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Dark", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
  await expect(page.getByLabel("Project name")).toHaveCSS("color", "rgb(239, 235, 227)");
  await page.screenshot({ path: "/tmp/template-saas-catalog-mobile-dark.png", fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
