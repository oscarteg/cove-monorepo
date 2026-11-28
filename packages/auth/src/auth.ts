import "@tanstack/react-start/server-only";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { stripe } from "@better-auth/stripe";
import { db } from "@repo/db";
import * as schema from "@repo/db/schema";
import { sendEmail } from "@repo/email";
import { useLogger } from "@repo/logger/nitro";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { betterAuth } from "better-auth/minimal";
import { genericOAuth } from "better-auth/plugins/generic-oauth";
import { organization } from "better-auth/plugins/organization";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { and, eq } from "drizzle-orm";
import Stripe from "stripe";
import { ENV } from "varlock/env";

/**
 * Authelia (self-hosted OIDC) is the default SSO provider.
 *
 * It is only registered when configured, so an unconfigured clone starts up
 * without "missing clientId or clientSecret" warnings and simply falls back to
 * email + password. Endpoints are read from Authelia's discovery document, and
 * `genericOAuth` registers it as a first-class social provider — so the client
 * signs in with the standard `signIn.social({ provider: "authelia" })`.
 */
const autheliaIssuer = ENV.AUTHELIA_ISSUER_URL;
const autheliaClientId = ENV.AUTHELIA_CLIENT_ID;
const autheliaClientSecret = ENV.AUTHELIA_CLIENT_SECRET;

export const isAutheliaConfigured = Boolean(
  autheliaIssuer && autheliaClientId && autheliaClientSecret,
);

const autheliaPlugins =
  autheliaIssuer && autheliaClientId && autheliaClientSecret
    ? [
        genericOAuth({
          config: [
            {
              providerId: "authelia",
              discoveryUrl: `${autheliaIssuer}/.well-known/openid-configuration`,
              clientId: autheliaClientId,
              clientSecret: autheliaClientSecret,
              scopes: ["openid", "profile", "email"],
            },
          ],
        }),
      ]
    : [];

const billingPlugins =
  ENV.STRIPE_SECRET_KEY && ENV.STRIPE_WEBHOOK_SECRET && ENV.STRIPE_PRO_PRICE_ID
    ? [
        stripe({
          stripeClient: new Stripe(ENV.STRIPE_SECRET_KEY),
          stripeWebhookSecret: ENV.STRIPE_WEBHOOK_SECRET,
          organization: { enabled: true },
          subscription: {
            enabled: true,
            requireEmailVerification: true,
            plans: [{ name: "pro", priceId: ENV.STRIPE_PRO_PRICE_ID }],
            authorizeReference: async ({ user, referenceId }) => {
              const [membership] = await db
                .select()
                .from(schema.member)
                .where(
                  and(
                    eq(schema.member.organizationId, referenceId),
                    eq(schema.member.userId, user.id),
                  ),
                );
              return membership?.role === "owner";
            },
          },
        }),
      ]
    : [];

export const auth = betterAuth({
  baseURL: ENV.VITE_BASE_URL,
  secret: ENV.BETTER_AUTH_SECRET,
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (
        ctx.path.startsWith("/subscription/") &&
        (ctx.body?.customerType ?? ctx.query?.customerType) !== "organization"
      ) {
        throw new APIError("FORBIDDEN", { message: "Subscriptions belong to organizations." });
      }
    }),
  },
  onAPIError: {
    onError: (error) => {
      if (error instanceof APIError && error.status !== "INTERNAL_SERVER_ERROR") return;
      useLogger().error(error instanceof Error ? error : String(error));
    },
  },
  telemetry: {
    enabled: false,
  },
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),

  // https://better-auth.com/docs/integrations/tanstack#usage-tips
  plugins: [
    ...autheliaPlugins,
    organization({
      requireEmailVerificationOnInvitation: true,
      organizationHooks: {
        beforeCreateOrganization: async ({ user }) => {
          if (!user.emailVerified)
            throw new APIError("FORBIDDEN", { message: "Verify your email first." });
        },
        beforeDeleteOrganization: async ({ organization }) => {
          const subscriptions = await db
            .select()
            .from(schema.subscription)
            .where(eq(schema.subscription.referenceId, organization.id));
          if (
            subscriptions.some(
              (item) =>
                item.stripeSubscriptionId &&
                item.status !== "canceled" &&
                item.status !== "incomplete_expired",
            )
          )
            throw new APIError("FORBIDDEN", {
              message: "Cancel the organization's subscription before deleting it.",
            });
        },
      },
      sendInvitationEmail: async ({ id, email, organization, inviter }) => {
        await sendEmail({
          to: email,
          subject: `Join ${organization.name}`,
          text: `${inviter.user.name} invited you to ${organization.name}.\n\n${new URL(`/invite/${id}`, ENV.VITE_BASE_URL)}\n\nSign in with ${email} to accept this invitation.`,
        });
      },
    }),
    ...billingPlugins,
    tanstackStartCookies(),
  ],

  // https://better-auth.com/docs/concepts/session-management#session-caching
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // 5 minutes
    },
  },

  // https://better-auth.com/docs/authentication/email-password
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    autoSignIn: false,
    // Delivery is the environment's problem, not this file's: with no email
    // provider configured the reset link is printed to the console, which is
    // all a fresh clone needs. See `src/lib/email`.
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Reset your password",
        text: [
          `Hi ${user.name || "there"},`,
          "",
          "Use the link below to choose a new password. It expires in one hour.",
          "",
          url,
          "",
          "If you didn't ask to reset your password, you can ignore this email.",
        ].join("\n"),
      });
    },
  },

  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: "Verify your email",
        text: `Hi ${user.name || "there"},\n\nVerify your email to finish creating your account:\n\n${url}\n\nThis link expires in one hour. If you did not request it, ignore this email.`,
      });
    },
  },

  user: {
    // Off by default in Better Auth. The settings screen exposes it behind a
    // confirmation dialog; deletion requires a live session.
    deleteUser: {
      enabled: true,
      beforeDelete: async (user) => {
        const [ownedOrganization] = await db
          .select()
          .from(schema.member)
          .where(and(eq(schema.member.userId, user.id), eq(schema.member.role, "owner")));
        if (ownedOrganization)
          throw new APIError("FORBIDDEN", {
            message:
              "Transfer organization ownership and leave the organization before deleting your account.",
          });
      },
    },
  },

  advanced: { database: { joins: true } },
});
