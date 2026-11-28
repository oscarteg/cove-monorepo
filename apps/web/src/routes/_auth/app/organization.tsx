import { authClient } from "@repo/auth/auth-client";
import { Button } from "@repo/ui/components/button";
import { Input } from "@repo/ui/components/input";
import { Label } from "@repo/ui/components/label";
import { SectionHeader } from "@repo/ui/components/rams-core";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/_auth/app/organization")({
  component: OrganizationPage,
});

function OrganizationPage() {
  const { user } = Route.useRouteContext();
  const organizations = authClient.useListOrganizations();
  const active = authClient.useActiveOrganization();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "member">("member");
  const organization = active.data;
  const role = organization?.members.find((member) => member.userId === user.id)?.role;
  const canManage = role === "owner" || role === "admin";
  const action = useMutation({
    mutationFn: async (operation: () => Promise<{ error: { message?: string } | null }>) => {
      const result = await operation();
      if (result.error) throw new Error(result.error.message || "Unable to update organization.");
    },
    onSuccess: () => {
      organizations.refetch();
      active.refetch();
    },
  });

  return (
    <div className="mx-auto w-full max-w-4xl space-y-10 p-6 md:p-10">
      <header>
        <h1 className="text-3xl font-semibold">Organization</h1>
        <p className="mt-2 text-muted-foreground">
          Switch workspaces, invite teammates, and manage access.
        </p>
      </header>
      {(action.error || organizations.error || active.error) && (
        <p role="alert" className="text-destructive">
          {action.error?.message || organizations.error?.message || active.error?.message}
        </p>
      )}
      <section aria-label="Your organizations" className="space-y-4">
        <SectionHeader label="Your organizations" />
        {organizations.isPending ? (
          <p role="status">Loading organizations...</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {organizations.data?.map((item) => (
              <Button
                key={item.id}
                variant={item.id === organization?.id ? "default" : "outline"}
                disabled={action.isPending}
                aria-pressed={item.id === organization?.id}
                onClick={() =>
                  action.mutate(() =>
                    authClient.organization.setActive({ organizationId: item.id }),
                  )
                }
              >
                {item.name}
              </Button>
            ))}
            {!organizations.data?.length && (
              <p>No organizations yet. Create your first workspace below.</p>
            )}
          </div>
        )}
      </section>
      <section aria-label="Create organization" className="space-y-4">
        <SectionHeader label="Create organization" />
        <form
          className="grid max-w-lg gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            action.mutate(async () => {
              const result = await authClient.organization.create({ name, slug });
              if (result.error) return result;
              // Refresh the session cookie as well as the database's active organization.
              return authClient.organization.setActive({ organizationId: result.data.id });
            });
          }}
        >
          <Label htmlFor="organization-name">Organization name</Label>
          <Input
            id="organization-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={100}
          />
          <Label htmlFor="organization-slug">Organization slug</Label>
          <Input
            id="organization-slug"
            value={slug}
            onChange={(event) => setSlug(event.target.value)}
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={80}
            aria-describedby="slug-help"
          />
          <p id="slug-help" className="text-sm text-muted-foreground">
            A unique name using lowercase letters, numbers, and hyphens.
          </p>
          <Button type="submit" disabled={action.isPending}>
            Create organization
          </Button>
        </form>
      </section>
      {organization && (
        <>
          <section aria-label="Members" className="space-y-4">
            <SectionHeader label={`${organization.name} members`} />
            <ul className="divide-y border-y">
              {organization.members.map((member) => (
                <li key={member.id} className="flex flex-wrap items-center gap-3 py-4">
                  <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
                    <p className="font-medium">{member.user.name}</p>
                    <p className="text-sm break-all text-muted-foreground">{member.user.email}</p>
                  </div>
                  {canManage ? (
                    <>
                      <label className="sr-only" htmlFor={`role-${member.id}`}>
                        Role for {member.user.email}
                      </label>
                      <select
                        id={`role-${member.id}`}
                        className="h-9 border bg-background px-2 text-sm"
                        value={member.role}
                        disabled={action.isPending || (role !== "owner" && member.role === "owner")}
                        onChange={(event) => {
                          const value = event.target.value;
                          if (value === "owner" || value === "admin" || value === "member")
                            action.mutate(() =>
                              authClient.organization.updateMemberRole({
                                memberId: member.id,
                                role: value,
                                organizationId: organization.id,
                              }),
                            );
                        }}
                      >
                        {(role === "owner" || member.role === "owner") && (
                          <option value="owner">Owner</option>
                        )}
                        <option value="admin">Admin</option>
                        <option value="member">Member</option>
                      </select>
                      <Button
                        variant="outline"
                        disabled={
                          action.isPending ||
                          member.userId === user.id ||
                          (role !== "owner" && member.role === "owner")
                        }
                        aria-label={`Remove ${member.user.email}`}
                        onClick={() =>
                          action.mutate(() =>
                            authClient.organization.removeMember({
                              memberIdOrEmail: member.id,
                              organizationId: organization.id,
                            }),
                          )
                        }
                      >
                        Remove
                      </Button>
                    </>
                  ) : (
                    <span className="text-sm">{member.role}</span>
                  )}
                </li>
              ))}
            </ul>
            <Button
              variant="outline"
              disabled={action.isPending}
              onClick={() =>
                action.mutate(() =>
                  authClient.organization.leave({ organizationId: organization.id }),
                )
              }
            >
              Leave organization
            </Button>
            <p className="text-sm text-muted-foreground">
              An organization must keep an owner. Promote another member before leaving.
            </p>
          </section>
          {canManage && (
            <section aria-label="Invitations" className="space-y-4">
              <SectionHeader label="Invitations" />
              <form
                className="grid max-w-lg gap-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  action.mutate(() =>
                    authClient.organization.inviteMember({
                      email,
                      role: inviteRole,
                      organizationId: organization.id,
                    }),
                  );
                }}
              >
                <Label htmlFor="invite-email">Teammate email</Label>
                <Input
                  id="invite-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
                <Label htmlFor="invite-role">Invitation role</Label>
                <select
                  id="invite-role"
                  className="h-9 border bg-background px-2"
                  value={inviteRole}
                  onChange={(event) =>
                    setInviteRole(event.target.value === "admin" ? "admin" : "member")
                  }
                >
                  <option value="member">Member</option>
                  <option value="admin">Admin</option>
                </select>
                <Button type="submit" disabled={action.isPending}>
                  Send invitation
                </Button>
              </form>
              <ul className="divide-y">
                {organization.invitations
                  .filter((invite) => invite.status === "pending")
                  .map((invite) => (
                    <li key={invite.id} className="flex flex-wrap items-center gap-3 py-3">
                      <span className="min-w-0 flex-1 break-all">
                        {invite.email} ({invite.role})
                      </span>
                      <Button
                        variant="outline"
                        disabled={action.isPending}
                        onClick={() =>
                          action.mutate(() =>
                            authClient.organization.inviteMember({
                              email: invite.email,
                              role: invite.role === "admin" ? "admin" : "member",
                              organizationId: organization.id,
                              resend: true,
                            }),
                          )
                        }
                      >
                        Resend
                      </Button>
                      <Button
                        variant="outline"
                        disabled={action.isPending}
                        onClick={() =>
                          action.mutate(() =>
                            authClient.organization.cancelInvitation({ invitationId: invite.id }),
                          )
                        }
                      >
                        Revoke
                      </Button>
                    </li>
                  ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
