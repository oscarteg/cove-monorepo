import { authClient } from "@repo/auth/auth-client";
import { Button } from "@repo/ui/components/button";
import { SectionHeader } from "@repo/ui/components/rams-core";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { exportMembers, getBilling } from "#/lib/billing/functions.ts";

export const Route = createFileRoute("/_auth/app/billing")({ component: BillingPage });

function BillingPage() {
  const active = authClient.useActiveOrganization();
  const organizationId = active.data?.id;
  const billing = useQuery({
    queryKey: ["billing", organizationId],
    enabled: Boolean(organizationId),
    queryFn: () => {
      if (!organizationId) throw new Error("Choose an organization first.");
      return getBilling({ data: { organizationId } });
    },
    refetchOnWindowFocus: true,
  });
  const checkout = useMutation({
    mutationFn: async (portal: boolean) => {
      if (!organizationId) throw new Error("Choose an organization first.");
      const result = portal
        ? await authClient.subscription.billingPortal({
            referenceId: organizationId,
            customerType: "organization",
            returnUrl: "/app/billing",
          })
        : await authClient.subscription.upgrade({
            plan: "pro",
            referenceId: organizationId,
            customerType: "organization",
            successUrl: "/app/billing",
            cancelUrl: "/app/billing",
          });
      if (result.error) throw new Error(result.error.message);
    },
  });
  const download = useMutation({
    mutationFn: async () => {
      if (!organizationId) throw new Error("Choose an organization first.");
      return exportMembers({ data: { organizationId } });
    },
    onSuccess: (members) => {
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(members, null, 2)], { type: "application/json" }),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "members.json";
      link.click();
      URL.revokeObjectURL(url);
    },
  });
  const owner = billing.data?.role === "owner";
  const pro = billing.data?.plan === "pro";
  return (
    <div className="mx-auto w-full max-w-4xl space-y-8 p-6 md:p-10">
      <header>
        <h1 className="text-3xl font-semibold">Billing</h1>
        <p className="mt-2 text-muted-foreground">
          Subscriptions belong to your organization. Only owners can change billing.
        </p>
      </header>
      {active.error && <p role="alert">{active.error.message}</p>}
      {active.isPending ? (
        <p role="status">Loading organization...</p>
      ) : !organizationId ? (
        <Link to="/app/organization" className="underline">
          Choose or create an organization
        </Link>
      ) : (
        <>
          <h2 className="text-xl font-medium">{active.data?.name}</h2>
          {billing.isPending && <p role="status">Loading subscription...</p>}
          {(billing.error || checkout.error || download.error) && (
            <p role="alert" className="text-destructive">
              {billing.error?.message || checkout.error?.message || download.error?.message}
            </p>
          )}
          {billing.data && (
            <>
              <section aria-label="Subscription" className="space-y-4 border p-6">
                <SectionHeader label="Current plan" />
                <p className="text-3xl font-semibold">{pro ? "Pro" : "Free"}</p>
                <p>
                  {pro
                    ? "Member exports are included."
                    : "Organizations, invitations, and personal notes are included."}
                </p>
                {billing.data.periodEnd && (
                  <p>
                    {billing.data.cancelAtPeriodEnd ? "Access ends" : "Current period ends"}{" "}
                    {new Date(billing.data.periodEnd).toLocaleDateString("en-US", {
                      timeZone: "UTC",
                    })}
                    .
                  </p>
                )}
                {!billing.data.configured && (
                  <p role="status" className="text-sm text-muted-foreground">
                    Billing is not configured. Set the Stripe key, webhook secret, and Pro price to
                    enable checkout.
                  </p>
                )}
                {owner ? (
                  <div className="flex flex-wrap gap-3">
                    {!pro && (
                      <Button
                        disabled={!billing.data.configured || checkout.isPending}
                        onClick={() => checkout.mutate(false)}
                      >
                        Upgrade to Pro
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      disabled={!billing.data.configured || checkout.isPending}
                      onClick={() => checkout.mutate(true)}
                    >
                      Manage billing
                    </Button>
                    <Button
                      variant="outline"
                      disabled={billing.isFetching}
                      onClick={() => billing.refetch()}
                    >
                      Refresh subscription
                    </Button>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Ask an organization owner to manage the subscription.
                  </p>
                )}
                <p className="text-sm text-muted-foreground">
                  Checkout shows the configured price. Access updates after Stripe confirms payment.
                </p>
              </section>
              <section aria-label="Pro features" className="space-y-3">
                <SectionHeader label="Member export" />
                <p>
                  Owners and admins on Pro can export the organization's member directory as JSON.
                </p>
                <Button
                  disabled={
                    !pro ||
                    (billing.data.role !== "owner" && billing.data.role !== "admin") ||
                    download.isPending
                  }
                  onClick={() => download.mutate()}
                >
                  Export members
                </Button>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
