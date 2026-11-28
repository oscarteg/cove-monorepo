# Architecture

The `apps/web` app follows Cove Monorepo's package boundaries. The optional `apps/marketing` workspace remains a static Astro site and shares visual language without importing React components.

## Boundaries

- `apps/web/src/routes/`: file-based routing, guest and authenticated layouts.
- `packages/auth/src/`: Better Auth configuration, browser client, auth queries, and server middleware.
- `packages/db/src/`: one server-only database client and the core auth schema.
- `packages/email/src/`: outbound email through console or Resend.
- `packages/ui/components/`: primitives and Rams compositions; tokens live in `packages/ui/styles/base.css`.
- `packages/notes/src/`: example feature owning its schema, data access, server functions, and screens. The web app mounts and registers it.

Modules depend on shared libraries and components. The database client does not import feature modules. Drizzle Kit discovers module schemas through `../*/src/schema.ts` from `packages/db`.

## Authentication and data

Route guards resolve the auth query and redirect guests. They improve navigation; server functions independently enforce authorization through `authMiddleware`. Sensitive mutations use `freshAuthMiddleware` to bypass the five-minute cookie cache. Notes queries scope records to the authenticated user.

Varlock validates configuration from `apps/web/.env.schema` and generates environment types. The database client additionally validates its PostgreSQL URL before creating a connection. Secrets remain in server-only modules.

TanStack Query owns server data. Zustand owns sidebar and command-menu state. Requests use evlog through `apps/web/src/start.ts` and `apps/web/nitro.config.ts`; browser Sentry and PostHog remain optional.

Migrations in `packages/db/migrations/` retain the original database history. The new workspace uses its own Compose project; existing template databases are left untouched.
