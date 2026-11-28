# SaaS template

A personal SaaS starter based on [Cove Monorepo](https://github.com/mugnavo/cove-monorepo), with a TanStack Start web app and shared packages and an optional static Astro marketing site.

- React, TanStack Router / Query / Form, Vite+, and Nitro SSR.
- PostgreSQL, Drizzle migrations, Better Auth, optional Authelia SSO.
- Login, verified signup, password reset, account settings, transactional email.
- Organizations, owner/admin/member roles, email invitations, and workspace switching.
- Optional Stripe subscriptions, billing portal, and server-enforced Pro entitlements.
- shadcn / Base UI primitives, Rams compositions, light and dark themes, interactive component catalog.
- App sidebar, command menu, example notes module, optional Sentry and PostHog.
- Vitest, MSW, Playwright, and CI checks.

## Preview

The component catalog, organization management, and billing screens use the same
Rams design system. These screenshots show the running app with synthetic test data.

![Component catalog with design tokens, interactive forms, and data states](docs/screenshots/components.png)

| Organizations and roles                                                            | Subscription management                                                     |
| ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| ![Organization members, roles, and invitations](docs/screenshots/organization.png) | ![Organization billing and Pro member export](docs/screenshots/billing.png) |

<details>
<summary>Mobile layout and dark theme</summary>

<img src="docs/screenshots/components-mobile.png" width="390" alt="Component catalog on a mobile screen in dark mode" />

</details>

## Start a project

Clone this repository as your new project. Use Node 26+, pnpm 12, Vite+, and Docker.

```sh
vp install
cp apps/web/.env.example apps/web/.env.local
# Set BETTER_AUTH_SECRET with a newly generated value: vpr auth:secret
docker compose --env-file apps/web/.env.local up -d db
vpr db migrate
vpr dev:web
```

The app runs on http://localhost:3000. Run `vpr dev:marketing` separately for the optional Astro site. Environment validation uses `apps/web/.env.schema`; optional providers stay disabled while blank.

Sign up, then open the verification link printed in the server terminal.
Visit `/app/organization` to create your workspace and `/app/components` for the UI catalog.
Configure Resend before inviting real users. Configure Stripe to enable checkout; free features work without it.

## Layout

```text
apps/web/            TanStack Start app, routes, and environment schema
apps/marketing/      Optional static Astro site
packages/auth/       Better Auth, organizations, verification, and Stripe
packages/db/         Database client, core schema, and migration history
packages/email/      Console and Resend email transports
packages/logger/     Shared request logging
packages/notes/      Example feature: schema, server functions, and UI
packages/ui/         Design tokens, primitives, and Rams compositions
tools/tsconfig/      Shared TypeScript configuration
apps/*/e2e/          Browser tests owned by each app
```

Use `@repo/*` imports between packages and `#/` imports with explicit `.ts` or `.tsx` extensions inside the web app. Add UI primitives with `vpr ui add <component>`. Dependency versions live in the pnpm catalog.

## Verify

```sh
vpr check
vpr test
vpr build
vpr test:e2e
```

Browser tests need Postgres with migrations applied and Playwright Chromium installed. `jj` does not run Git hooks, so run checks explicitly.

## Upstream updates

The `upstream` remote points to `mugnavo/cove-monorepo`. `.cove.jsonc` records the integrated
revision, and [the sync record](docs/upstream-sync.md) explains the intentional
differences. Use the bundled `sync-template` agent skill to review and apply
future updates while preserving the SaaS features and database history.

For a local update with Jujutsu:

```sh
jj git fetch --remote upstream --branch main
jj new main main@upstream
```

Resolve any conflicts, run the verification commands above, and update the sync
record before moving `main` and pushing. Upstream updates remain reviewable merges.

## Guides

- [Starting a project](docs/starting-a-project.md)
- [Architecture](docs/architecture.md) and [feature modules](docs/modules.md)
- [Development](docs/development.md) and [deployment](docs/deployment.md)
- [Design system](docs/ui.md), [auth](docs/auth.md), [database](docs/db.md), [email](docs/email.md)
- [Organizations and billing](docs/saas.md)
- [Marketing site](apps/marketing/README.md)
- [Upstream reconciliation](docs/upstream-sync.md)

Code is public domain under [Unlicense](LICENSE).
