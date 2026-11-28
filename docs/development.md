# Development

Day-to-day commands and workflows.

`vpr` is shorthand for `vp run` — the [Vite+](https://viteplus.dev/) task runner.
Prefer it over calling `pnpm`, `vitest`, or `tsc` directly; the wrappers carry
the workspace config.

## Prerequisites

- [Node.js](https://nodejs.org/en/download) >= 26
- [pnpm](https://pnpm.io/installation) >= 12
- [Vite+](https://viteplus.dev/guide/#install-vp) (`vp`)
- Docker, for the local Postgres

## First run

```sh
vp install
cp apps/web/.env.example apps/web/.env.local   # then fill it in
docker compose --env-file apps/web/.env.local up -d                     # Postgres on :5432
vpr db migrate
vpr dev
```

The app comes up at [http://localhost:3000](http://localhost:3000).

`vpr dev` runs both apps. Use `vpr dev:web` for the app alone or `vpr dev:marketing` for Astro. `./dev.sh` starts Postgres and the app; `./dev.sh marketing` starts the marketing site.

## Environment

Everything lives in `apps/web/.env.local`, seeded from
[`apps/web/.env.example`](../apps/web/.env.example).

| Variable                 | Required | What it does                                                                                                 |
| ------------------------ | -------- | ------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`           | **yes**  | Postgres connection string. Validated at boot — must start with `postgres`.                                  |
| `BETTER_AUTH_SECRET`     | **yes**  | Session signing secret. Generate one with `vpr auth:secret`.                                                 |
| `VITE_BASE_URL`          | yes      | The app's own origin. `http://localhost:3000` in development.                                                |
| `AUTHELIA_ISSUER_URL`    | no       | Authelia (self-hosted OIDC) SSO. The provider is only registered when the three `AUTHELIA_*` values are set. |
| `AUTHELIA_CLIENT_ID`     | no       |                                                                                                              |
| `AUTHELIA_CLIENT_SECRET` | no       |                                                                                                              |
| `VITE_AUTHELIA_ENABLED`  | no       | `"true"` renders the SSO button on `/login` and `/signup`.                                                   |
| `RESEND_API_KEY`         | no       | Outbound email. Blank prints messages (including reset links) to the console instead of sending.             |
| `EMAIL_FROM`             | no       | Verified sender. Required _only_ when `RESEND_API_KEY` is set — otherwise startup throws.                    |
| `VITE_SENTRY_DSN`        | no       | Error monitoring. Blank disables Sentry.                                                                     |
| `VITE_POSTHOG_KEY`       | no       | Product analytics. Blank disables PostHog.                                                                   |
| `VITE_POSTHOG_HOST`      | no       | Defaults to `https://us.i.posthog.com`.                                                                      |

Varlock validates required values from `apps/web/.env.schema`. Installation generates types;
run `vpr env:codegen` again after editing the schema. The database URL is also
validated by the database module.

`VITE_AUTHELIA_ENABLED`, `VITE_SENTRY_DSN`, and `VITE_POSTHOG_*` configure the
browser bundle at build time. Server credentials and `VITE_BASE_URL` are resolved
at runtime.

Using Authelia? Register `http://localhost:3000/api/auth/callback/authelia` as
the redirect URI on the OIDC client.

## Database

Drizzle Kit runs from the root:

```sh
vpr db generate        # diff the schema, write a migration
vpr db migrate         # apply pending migrations
vpr db studio          # browse the data
```

Schema lives in `packages/db/src/schema/` for core tables and
`packages/*/src/schema.ts` for module tables — both are covered by Drizzle Kit's
glob, so a new module needs no central registration.

**`packages/db/src/schema/auth.schema.ts` is generated.** After changing the
Better Auth config in `packages/auth/src/auth.ts`, regenerate it and produce a
migration:

```sh
vpr auth:generate
vpr db generate
```

## Checks

```sh
vpr check          # format + lint + typecheck — the one to run before pushing
vpr check:fix      # and fix what it can
vpr lint           # type-aware lint; this also type-checks, so no separate tsc
vpr format         # Oxfmt
vpr test           # Vitest
vpr test:e2e       # Playwright
vpr build          # only when you need to verify production output
```

`vpr lint` is type-aware and runs the type checker, so there's no reason to run
`tsc --noEmit` separately. Don't build after every change — if `vpr check`
passes, assume the change works.

Oxfmt runs on staged files via Vite+'s pre-commit hook. **`jj` does not run git
hooks**, so on `jj commit` the formatter never fires — run `vpr check` yourself
before pushing. CI is the backstop, not the first line of defence.

## Testing

Unit and integration tests are Vitest, colocated as `*.test.ts` next to the code
(`packages/*/src/`, `apps/web/src/lib/`, `apps/web/src/stores/`, `apps/web/src/mocks/`). HTTP is
stubbed with MSW — handlers in `apps/web/src/mocks/handlers.ts`.

End-to-end tests live with each browser app, in
[`apps/web/e2e/`](../apps/web/e2e/) and
[`apps/marketing/e2e/`](../apps/marketing/e2e/).
Each app's `playwright.config.ts` builds and serves its own production output.
The root `vpr test:e2e` command runs both suites.

- **`marketing`** runs against a preview of the static build.
- **`app`** runs against the real SSR server — the same Nitro output the Docker
  image runs — so it needs Postgres with migrations applied.

```sh
docker compose --env-file apps/web/.env.local up -d db
vpr db migrate
pnpm --filter @repo/web exec playwright install chromium   # first run only
vpr test:e2e
```

`DATABASE_URL` defaults to the compose database; export it to point elsewhere.

## UI components

`packages/ui/components` vendors shadcn/ui primitives via the CLI. Add one:

```sh
vpr ui add button          # into packages/ui/components
```

Vendored primitives in `packages/ui/components/` are **lint-ignored on purpose**:
they're regenerated by the CLI, so local fixes are lost on the next `add`. Put
your own compositions outside that directory.

Icons: [`lucide-react`](https://lucide.dev) with an `Icon` suffix
(`import { Loader2Icon } from "lucide-react"`), and
`@icons-pack/react-simple-icons` for brand marks (`SiGithub`).

## Dependencies

Versions are shared through the pnpm catalog in
[`pnpm-workspace.yaml`](../pnpm-workspace.yaml). Declare `"react": "catalog:"` in
a package, never a literal version.

```sh
vpr deps      # selective upgrades via taze (pinned, 3-day maturity window)
vpr fallow    # find unused dependencies
```

Run `vp install` after pulling. If setup, runtime, or package-manager behaviour
looks wrong, `vp env doctor` is the first thing to try.

## Agent conventions

[`.agents/`](../.agents/) holds the conventions AI agents follow in this repo —
[TanStack patterns](../.agents/data-flow.md),
[auth](../.agents/auth.md), [TypeScript](../.agents/typescript.md), and
[workflow](../.agents/workflow.md). [`AGENTS.md`](../AGENTS.md) is the entry
point.
