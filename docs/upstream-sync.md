# Upstream sync record

- Source: https://github.com/mugnavo/cove-monorepo
- Upstream revision: `0f36c4cedb053db6bf0a71858b4b80ff26355427`.
- Starter features ported from local commit `d57ddc68b1bab90c720cddcb9326c8b0f71444b5` in the previous template workspace.
- This workspace starts directly from the selected monorepo upstream. Its history shares the upstream ancestor; the previous single-app merge is not imported.

## Preserved behavior

- Rams tokens and shared UI, light/dark themes, component catalog, and README screenshots.
- Verified signup, password reset, account settings, Authelia configuration, console/Resend email, and telemetry integrations.
- Organizations, roles, invitations, organization-owned Stripe subscriptions, signed webhooks, and server-enforced Pro exports.
- Personal notes, the app shell, and the optional Astro marketing application.
- Both existing migrations and their snapshots without schema changes.

## Monorepo integration

The app lives in `apps/web`. Auth, database, email, logger, notes, and UI live in shared `packages/*`; TypeScript configuration follows upstream's `tools/tsconfig` layout. Package imports use `@repo/*`; the web app retains its private `#/` imports.

The app owns `apps/web/.env.schema` and generated environment types. Server configuration loads at runtime, including in the non-root Docker image. The Vite Task build explicitly passes runtime settings needed by Varlock validation, without treating secrets as build-cache inputs. Client configuration remains a build input. No local credentials were copied from the old workspace.

The marketing packages retain the original verified versions in the shared catalog. This avoids adopting Astro's newer automatic background preview behavior as a side effect of moving workspaces. Existing compiler and legacy Solid peer compatibility pins are retained.

## Verification

- Monorepo lint/types and 35 unit tests passed.
- Both migrations applied to a disposable PostgreSQL database.
- All 21 production browser tests passed, including app and marketing builds, verification emails, invitations and roles, signed webhook transitions, paid exports, and tenant isolation.
- Desktop/mobile and light/dark screenshots inspected; the existing README images are preserved.
- Final formatting, lint, and types passed with no warnings or errors; all 35 unit tests passed.
- Per-app Playwright suites passed: 18 web tests and 3 marketing tests, retaining all 21 scenarios.
- The Node 26 image built successfully. Real signup and email verification passed on a read-only filesystem with a different runtime origin and secret.

Live Stripe checkout/portal, Resend delivery, Authelia, Sentry, and PostHog still require external credentials and were not exercised. Existing user databases were not modified.

## Future updates

Use `.agents/skills/sync-template/SKILL.md`, fetch `main@upstream`, and review a normal merge. Preserve the custom features and migration history, run the same checks, then update `.cove.jsonc` with the reviewed revision and sync date.
