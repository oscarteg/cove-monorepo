import { authClient } from "@repo/auth/auth-client";
import { Button } from "@repo/ui/components/button";
import { Input } from "@repo/ui/components/input";
import { Label } from "@repo/ui/components/label";
import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/verify-email")({
  validateSearch: (search: Record<string, unknown>): { error?: string } => ({
    error: typeof search.error === "string" ? search.error : undefined,
  }),
  component: VerifyEmailPage,
});

function VerifyEmailPage() {
  const { error } = Route.useSearch();
  const [email, setEmail] = useState("");
  const session = authClient.useSession();
  const resend = useMutation({
    mutationFn: async () => {
      const result = await authClient.sendVerificationEmail({
        email: session.data?.user.email ?? email,
        callbackURL: "/app",
      });
      if (result.error) throw new Error(result.error.message);
    },
  });
  return (
    <main className="mx-auto flex min-h-svh max-w-lg flex-col justify-center gap-5 p-6">
      <h1 className="text-3xl font-semibold">Check your email</h1>
      <p>Open the verification link to activate your account. The link expires after one hour.</p>
      {error && (
        <p role="alert" className="text-destructive">
          This verification link is invalid or expired. Request a new one below.
        </p>
      )}
      {session.data?.user.emailVerified ? (
        <Link to="/app" className="underline">
          Email verified. Open your dashboard
        </Link>
      ) : (
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            resend.mutate();
          }}
        >
          <Label htmlFor="verification-email">Email</Label>
          <Input
            id="verification-email"
            type="email"
            autoComplete="email"
            required
            value={session.data?.user.email ?? email}
            readOnly={Boolean(session.data)}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Button type="submit" disabled={resend.isPending}>
            Resend verification email
          </Button>
          {resend.isSuccess && (
            <p role="status">If this address needs verification, a new link is on its way.</p>
          )}
          {resend.error && (
            <p role="alert" className="text-destructive">
              {resend.error.message}
            </p>
          )}
        </form>
      )}
      <Link to="/login" className="underline">
        Back to sign in
      </Link>
    </main>
  );
}
