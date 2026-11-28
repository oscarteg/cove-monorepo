type Subscription = {
  plan: string;
  status: string | null;
  periodEnd: Date | null;
  trialEnd: Date | null;
};

/** Access ends when the paid period or trial expires, even if a webhook is delayed. */
export function hasProEntitlement(subscription: Subscription, now = new Date()): boolean {
  if (subscription.plan !== "pro") return false;
  const expiresAt =
    subscription.status === "trialing" ? subscription.trialEnd : subscription.periodEnd;
  return (
    (subscription.status === "active" || subscription.status === "trialing") &&
    expiresAt !== null &&
    expiresAt > now
  );
}
