# Phenix Backend – Development Guide

This guide assumes you already have PostgreSQL, Redis, and Keycloak running locally. It focuses on Node/Prisma/Zod setup and day‑to‑day workflows.

## Prerequisites

- Node.js 20.x and npm (latest)
- PostgreSQL reachable at your configured `DATABASE_URL`
- Redis reachable at your configured `REDIS_URL`
- Keycloak realm and clients (see `keycloak/realm-phenix.json`)

## Quick Start

1. Clone and install

   ```bash
   npm ci
   ```

2. Create `.env` (or use your shell env). Minimal variables:

   ```bash
   # Postgres (public schema used by Prisma metadata)
   DATABASE_URL=postgresql://postgres:postgres@localhost:5434/phenix?schema=public

   # Redis
   REDIS_URL=redis://localhost:6380

   # Keycloak
   KEYCLOAK_BASE_URL=http://localhost:8080
   KEYCLOAK_REALM=phenix
   KEYCLOAK_CLIENT_ID=phenix-backend
   KEYCLOAK_CLIENT_SECRET=change-me
   ```

3. Prisma introspection and codegen

   ```bash
   npm run prisma:pull
   npm run prisma:generate
   ```

   This generates Prisma Client and Zod schemas. Do not import from `src/shared/zod/schemas/**` directly; use small re-exports under `src/shared/zod/selected/**` when needed.

4. Run the app

   ```bash
   npm run start:dev
   ```

5. Run tests and lint

   ```bash
   npm run lint
   npm test -- --passWithNoTests
   ```

## Development Workflows

- Guards: All tenant-aware endpoints must use `TenantGuard` + `TenantAuthorizationGuard`. Keycloak guards (`AuthGuard`, `ResourceGuard`, `RoleGuard`) are registered globally.
- Multi-tenancy: All DB access is through Prisma repositories wrapped by `PrismaTenantClientFactory.withTenant(tenantSlug, fn)` which sets `search_path` to `tenant_{slug}`.
- Validation: Controllers use `ZodValidationPipe` with generated Zod schemas (selected re-exports).
- Events: Emit domain events with `EventBusService.emitEvent(...)`. Validation processing uses Redis Streams consumers.
- Logging: Structured JSON logs via Winston, including correlationId, tenantId, userId, duration.

## Git Hooks and CI

- Husky installs via `npm run prepare`.
- Pre-commit runs `lint-staged` (configure as needed).
- Commit messages are checked by `commitlint` (Conventional Commits).
- GitHub Actions runs: install (cached), lint, tests, `prisma:generate`, build, and Semgrep analysis.

## Common Commands

```bash
# One-time setup (after clone)
npm ci && npm run prisma:pull && npm run prisma:generate

# Start dev server
npm run start:dev

# Lint & test
npm run lint && npm test -- --passWithNoTests
```

## Troubleshooting

- P4001 (empty schema on `prisma db pull`): ensure database has tables; run your schema init scripts, then re-run pull/generate.
- Zod type compile slowness: import via `src/shared/zod/selected/**` re-exports only.
- 401 on protected routes: verify Keycloak token and include `X-Tenant-Id` header that matches role prefix `tenant:{slug}:*`.
