# RBAC Model (Hybrid: Keycloak + Internal Tables)

We use a hybrid model:

- Keycloak is the source of truth for authentication and authorization at request time.
- Internal tables store validated roles and assignments for integrity, reporting, and evolution.

## Why not a `roles` column?

A freeform array/JSON column can drift and create dangling roles on rename. Using normalized tables enforces referential integrity and makes reporting easier.

## Tables (conceptual)

- `roles` (global or tenant-aware):
  - `id`, `role_slug` (e.g., `admin`, `staff`, `viewer`), `description`, `is_system`
- `user_roles` (tenant-scoped assignment):
  - `id`, `user_id`, `tenant_slug`, `role_id`, `assigned_at`
- Optional `role_mappings` (Keycloak→Internal):
  - `id`, `keycloak_role` (e.g., `tenant:demo-insurance:admin`), `role_id`, `tenant_slug`

Note: Implementation can be added to Prisma schema when needed. Today, request-time checks rely on Keycloak.

## Request-time authorization

- `TenantAuthorizationGuard` inspects Keycloak token roles like `tenant:{slug}:{role}`.
- If a matching role is present (e.g., `tenant:demo-insurance:admin`), the request is authorized for that tenant.
- Internal tables are not consulted at request time initially; they maintain a consistent, queryable record.

## Mapping Keycloak → Internal

- Keycloak roles in `keycloak/realm-phenix.json` are IAM roles.
- Map them to internal roles per tenant using `role_mappings` (when implemented) to ensure consistency during role renames.
- Recommended internal role slugs: `admin`, `staff`, `viewer`.

## Tenant scoping

- Store `tenant_slug` on `user_roles` (and optionally `role_mappings`).
- This keeps per-tenant assignments explicit and prevents cross-tenant leakage.

## Evolution path

1. Keep Keycloak as the enforcement layer (current).
2. Populate `roles` and `user_roles` from operational needs (reporting/audit).
3. Add scheduled sync or on-demand reconciliation between Keycloak roles and internal tables.
4. Optionally enforce additional constraints from internal tables in business logic where needed.

## Script cleanup

`scripts/add-roles-column.sh` is obsolete in this model and should be removed. Normalized `roles`/`user_roles` (and optional `role_mappings`) supersede a single `roles` column.
