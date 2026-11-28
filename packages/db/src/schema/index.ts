// Core / shared schema only. Feature modules define their own tables in
// src/modules/<module>/schema.ts (picked up by drizzle.config.ts) and must NOT
// be re-exported here — the shared database module never imports modules. See README.md.
export * from "./auth.schema";
