# Environment Setup (Prisma & Zod Focus)

This guide assumes PostgreSQL, Redis, and Keycloak are already installed and running locally. These steps cover only app configuration and Prisma/Zod generation.

## 1) Node and dependencies

```bash
node -v   # should be 20.x
npm -v    # latest recommended
npm ci
```

## 2) Environment variables

Create a `.env` file at the repository root (or export these in your shell):

```bash
# Database (public schema used by Prisma for metadata)
DATABASE_URL=postgresql://postgres:postgres@localhost:5434/phenix?schema=public

# Redis
REDIS_URL=redis://localhost:6380

# Keycloak
KEYCLOAK_BASE_URL=http://localhost:8080
KEYCLOAK_REALM=phenix
KEYCLOAK_CLIENT_ID=phenix-backend
KEYCLOAK_CLIENT_SECRET=change-me
```

## 3) Prisma: introspect and generate

```bash
npm run prisma:pull
npm run prisma:generate
```

This will:

- Generate Prisma Client in `node_modules/.prisma/client`
- Generate Zod schemas under `src/shared/zod/schemas/**` (gitignored)

Important:

- Do not import from `src/shared/zod/schemas/**` directly in app code.
- Prefer small re-exports under `src/shared/zod/selected/**` to keep TS build fast.

## 4) Run the application

```bash
npm run start:dev
```

Access the health endpoint: `GET http://localhost:3000/health`

## 5) Test and lint

```bash
npm run lint
npm test -- --passWithNoTests
```

## 6) Multi-tenancy and auth (quick notes)

- Include `X-Tenant-Id: <tenant-slug>` header on all tenant-aware requests.
- Keycloak guards are global. `TenantGuard` + `TenantAuthorizationGuard` enforce per-tenant access.
- All DB work must run under `PrismaTenantClientFactory.withTenant(slug, fn)`.

## Troubleshooting

- P4001 on `prisma db pull`: initialize your database schema first (create tables), then re-run pull/generate.
- TypeScript overhead with Zod: use `src/shared/zod/selected/**` re-exports instead of importing the full generated tree.
- Auth 401: ensure you have a valid Keycloak bearer token and a role matching `tenant:{slug}:*`.
