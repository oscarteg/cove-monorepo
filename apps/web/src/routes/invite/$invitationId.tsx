import { authClient } from "@repo/auth/auth-client";
import { Button } from "@repo/ui/components/button";
import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/invite/$invitationId")({ component: InvitationPage });

function InvitationPage() {
  const { invitationId } = Route.useParams();
  const session = authClient.useSession();
  const invitation = useQuery({
    queryKey: ["invitation", invitationId, session.data?.user.id],
    enabled: Boolean(session.data?.user.emailVerified),
    queryFn: async () => {
      const result = await authClient.organization.getInvitation({ query: { id: invitationId } });
      if (result.error) throw new Error(result.error.message);
      return result.data;
    },
  });
  const respond = useMutation({
    mutationFn: async (accept: boolean) => {
      const result = accept
        ? await authClient.organization.acceptInvitation({ invitationId })
        : await authClient.organization.rejectInvitation({ invitationId });
      if (result.error) throw new Error(result.error.message);
      if (accept && result.data?.invitation) {
        const active = await authClient.organization.setActive({
          organizationId: result.data.invitation.organizationId,
        });
        if (active.error) throw new Error(active.error.message);
      }
      return accept;
    },
  });
  return (
    <main className="mx-auto flex min-h-svh max-w-lg flex-col justify-center gap-5 p-6">
      <h1 className="text-3xl font-semibold">Organization invitation</h1>
      {session.isPending ? (
        <p role="status">Loading...</p>
      ) : !session.data ? (
        <>
          <p>
            Sign in with the email address that received this invitation, then open this invitation
            link again.
          </p>
          <div className="flex gap-4">
            <Link to="/login" className="underline">
              Sign in
            </Link>
            <Link to="/signup" className="underline">
              Create account
            </Link>
          </div>
        </>
      ) : !session.data.user.emailVerified ? (
        <Link to="/verify-email" className="underline">
          Verify your email to continue
        </Link>
      ) : respond.isSuccess ? (
        <>
          <p role="status">{respond.data ? "Invitation accepted." : "Invitation declined."}</p>
          <Link to="/app/organization" className="underline">
            Open organizations
          </Link>
        </>
      ) : (
        <>
          {invitation.isPending && <p role="status">Loading invitation...</p>}
          {(invitation.error || respond.error) && (
            <p role="alert" className="text-destructive">
              {invitation.error?.message || respond.error?.message}
            </p>
          )}
          {invitation.data && (
            <>
              <p>
                Join <strong>{invitation.data.organizationName}</strong> as {invitation.data.role}.
              </p>
              <p className="text-sm text-muted-foreground">
                Signed in as {session.data.user.email}.
              </p>
              <div className="flex gap-3">
                <Button disabled={respond.isPending} onClick={() => respond.mutate(true)}>
                  Accept invitation
                </Button>
                <Button
                  variant="outline"
                  disabled={respond.isPending}
                  onClick={() => respond.mutate(false)}
                >
                  Decline
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </main>
  );
}
