# Organizations and billing

## Local use

1. Apply migrations with `vpr db migrate`, then run `vpr dev`.
2. Sign up and open the verification URL in the server terminal.
3. Open `/app/organization`, create an organization, and invite another email.
4. Sign up and verify that email, then open its invitation URL and accept.
5. Use the organization buttons to switch the active workspace.

The existing notes example is personal: switching organizations does not share
notes. Organization data must use the organization ID and a fresh membership
check on every server request, following `apps/web/src/lib/billing/functions.ts`.

## Access

- **Owner:** membership administration, ownership transfers, and billing.
- **Admin:** invitations and member administration, without billing changes.
- **Member:** organization access, without invitations or role changes.

Better Auth checks organization API permissions on the server, including
invitation recipient, expiry, revocation, and last-owner protection. Promote
another member to owner before leaving. Account deletion is blocked while the
user owns an organization. Organization deletion is blocked until its Stripe
subscription is canceled.

The organization screen supports creating and switching workspaces, invitations,
resending/revoking invites, accepting/declining them, role changes, member removal,
and leaving. Invitation links work for existing or new accounts; after signing in,
reopen the invitation from the email.

## Stripe setup

Create a recurring price in your Stripe test environment, then set:

- `STRIPE_SECRET_KEY`: the account's secret API key.
- `STRIPE_PRO_PRICE_ID`: the recurring price for the `pro` plan.
- `STRIPE_WEBHOOK_SECRET`: the signing secret for this endpoint.

Register `/api/auth/stripe/webhook` on the app's public origin. Subscribe to
`checkout.session.completed`, `customer.subscription.created`,
`customer.subscription.updated`, and `customer.subscription.deleted`.
For local testing, forward those events with the Stripe CLI and use the signing
secret it prints. Configure the Stripe customer portal for payment methods and
cancellation. Configure the price, taxes, currency, and cancellation policy in
Stripe before taking real payments.

`/app/billing` shows the active organization's current plan. Owners can start
hosted checkout or open the customer portal. Missing configuration disables
checkout with setup guidance. No local switch grants paid access.

The official Better Auth Stripe plugin verifies webhook signatures and persists
subscription state. The application reads that state on the server: Pro requires
an `active` paid period or `trialing` trial that has not expired. A scheduled
cancellation keeps access through the current period; `past_due`, unpaid,
canceled, paused, expired, and unknown plans deny access. A delayed webhook cannot
extend access beyond the stored period.

The reference paid feature is the member directory JSON export, available only
to owners/admins of a Pro organization. Both membership and entitlement are
checked against the database with a fresh session. Hiding a button is not the
authorization boundary.

## Email and deployment

Set `RESEND_API_KEY` and a verified `EMAIL_FROM` to deliver verification,
invitation, and reset messages. Without a key, messages appear in local server
logs. Treat these logs as credentials while links are valid. Do not use the
console transport for a public signup flow.

Stripe settings are read at runtime; the same image can use different test/live
keys and prices. Apply the additive organization/subscription migration before
starting the updated app. Existing accounts and notes are preserved; unverified
accounts must verify their email.

Schema generation requires all Stripe settings to avoid accidentally removing
the optional plugin's tables. The checked-in schema and migrations work without
Stripe configuration.

## Checks

`vpr test` covers entitlement deadlines and terminal states. `vpr test:e2e`
uses PostgreSQL, console-delivered verification links, multiple isolated users,
and locally signed Stripe events. It checks invitation recipient restrictions,
member/admin permissions, tenant boundaries, duplicate subscription delivery,
bad signatures, payment failure/cancellation, and protected member exports.

Browser tests use test-only keys and `/tmp/template-saas-e2e.log` for mail capture.
They do not charge a card or call a live email provider. Before launch, complete
a test-mode checkout, portal cancellation, and delivered email with your own
configured accounts.
