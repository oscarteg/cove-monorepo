import { describe, expect, it } from "vite-plus/test";

import { hasProEntitlement } from "./entitlements.ts";

describe("subscription entitlements", () => {
  const now = new Date("2026-11-28T12:00:00Z");
  const future = new Date("2026-12-28T12:00:00Z");
  it("grants paid access until the current period ends, including scheduled cancellation", () => {
    expect(
      hasProEntitlement({ plan: "pro", status: "active", periodEnd: future, trialEnd: null }, now),
    ).toBe(true);
  });
  it("uses the trial deadline for trialing subscriptions", () => {
    expect(
      hasProEntitlement(
        { plan: "pro", status: "trialing", periodEnd: null, trialEnd: future },
        now,
      ),
    ).toBe(true);
    expect(
      hasProEntitlement({ plan: "pro", status: "trialing", periodEnd: future, trialEnd: now }, now),
    ).toBe(false);
  });
  it.each(["past_due", "unpaid", "canceled", "incomplete", "incomplete_expired", "paused", null])(
    "denies %s subscriptions",
    (status) => {
      expect(
        hasProEntitlement({ plan: "pro", status, periodEnd: future, trialEnd: future }, now),
      ).toBe(false);
    },
  );
  it("fails closed for unknown plans, absent periods, and an expired period", () => {
    expect(
      hasProEntitlement({ plan: "free", status: "active", periodEnd: future, trialEnd: null }, now),
    ).toBe(false);
    expect(
      hasProEntitlement({ plan: "pro", status: "active", periodEnd: null, trialEnd: null }, now),
    ).toBe(false);
    expect(
      hasProEntitlement({ plan: "pro", status: "active", periodEnd: now, trialEnd: null }, now),
    ).toBe(false);
  });
});
