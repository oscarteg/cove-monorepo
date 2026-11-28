# syntax=docker/dockerfile:1

# Multi-stage build for the TanStack Start SSR app (apps/web).
# The runtime image serves the self-contained Nitro output on Node — no static
# host assumptions. Built and published to ghcr by CI (see .github/workflows).

# ---- base: Node + pnpm (pinned by package.json packageManager) ----
FROM node:26-slim AS base
ENV PNPM_HOME="/pnpm" \
    PATH="/pnpm:$PATH"
# Vite+ is a Rust binary that initialises an HTTP client on startup and panics
# without system CA certificates, which node:*-slim does not ship.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# ---- build: install the whole workspace and build the SSR server ----
FROM base AS build
# Copy the project (exclusions in .dockerignore) and install with the frozen
# lockfile so the image matches the committed dependency graph.
COPY . .
RUN npm install --global "$(node -p 'JSON.parse(require("fs").readFileSync("package.json", "utf8")).packageManager')"
# The repo's `prepare` script runs `vp config` — a dev-machine step that needs
# git and a .git dir we deliberately don't ship. Drop it inside the image so a
# normal install still runs the dependency build scripts (esbuild, ...).
RUN pnpm pkg delete scripts.prepare
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
# Produces .output (Nitro bundles its own runtime dependencies).
RUN pnpm env:codegen && BETTER_AUTH_SECRET=build-only-not-a-runtime-secret-32-chars pnpm build:web
# Varlock resolves runtime values through its CLI, which Nitro does not bundle.
RUN mkdir -p /runtime/node_modules/.bin \
 && cp -RL node_modules/varlock /runtime/node_modules/varlock \
 && ln -s ../varlock/bin/cli.js /runtime/node_modules/.bin/varlock

# ---- runner: slim image that only serves the Nitro output ----
FROM node:26-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000
# CA certificates for outbound TLS (OAuth providers, database, external APIs),
# plus the non-root user the server runs as.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 --ingroup nodejs nodejs
COPY --from=build --chown=nodejs:nodejs /app/apps/web/.output ./.output
COPY --from=build --chown=nodejs:nodejs /app/apps/web/.env.schema ./.env.schema
COPY --from=build --chown=nodejs:nodejs /runtime/node_modules ./node_modules
USER nodejs
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
