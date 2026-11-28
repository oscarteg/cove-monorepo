import { freshAuthMiddleware } from "@repo/auth/tanstack/middleware";
import { db } from "@repo/db";
import { member, subscription, user } from "@repo/db/schema";
import { createServerFn } from "@tanstack/react-start";
import { and, eq } from "drizzle-orm";
import { createError } from "evlog";
import * as v from "valibot";
import { ENV } from "varlock/env";

import { hasProEntitlement } from "#/lib/billing/entitlements.ts";

const OrganizationInput = v.object({
  organizationId: v.pipe(v.string(), v.minLength(1), v.maxLength(128)),
});

async function organizationAccess(userId: string, organizationId: string) {
  const [membership] = await db
    .select()
    .from(member)
    .where(and(eq(member.userId, userId), eq(member.organizationId, organizationId)));
  if (!membership) throw createError({ status: 403, message: "Organization membership required." });
  const subscriptions = await db
    .select()
    .from(subscription)
    .where(eq(subscription.referenceId, organizationId));
  const pro = subscriptions.find((item) => hasProEntitlement(item));
  return { role: membership.role, pro };
}

export const getBilling = createServerFn({ method: "GET" })
  .middleware([freshAuthMiddleware])
  .validator((input: unknown) => v.parse(OrganizationInput, input))
  .handler(async ({ data, context }) => {
    const access = await organizationAccess(context.user.id, data.organizationId);
    return {
      configured: Boolean(
        ENV.STRIPE_SECRET_KEY && ENV.STRIPE_WEBHOOK_SECRET && ENV.STRIPE_PRO_PRICE_ID,
      ),
      role: access.role,
      plan: access.pro ? "pro" : "free",
      status: access.pro?.status,
      periodEnd: access.pro?.periodEnd?.toISOString(),
      cancelAtPeriodEnd: access.pro?.cancelAtPeriodEnd ?? false,
    };
  });

export const exportMembers = createServerFn({ method: "POST" })
  .middleware([freshAuthMiddleware])
  .validator((input: unknown) => v.parse(OrganizationInput, input))
  .handler(async ({ data, context }) => {
    const access = await organizationAccess(context.user.id, data.organizationId);
    if (access.role !== "owner" && access.role !== "admin")
      throw createError({ status: 403, message: "Organization administrator access required." });
    if (!access.pro)
      throw createError({ status: 403, message: "An active Pro subscription is required." });
    return db
      .select({ name: user.name, email: user.email, role: member.role })
      .from(member)
      .innerJoin(user, eq(member.userId, user.id))
      .where(eq(member.organizationId, data.organizationId));
  });
