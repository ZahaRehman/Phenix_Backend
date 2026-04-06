# Phenix Backend - Database Schema

This directory contains the complete SQL schema for the Phenix Backend MVP database with multi-tenant (schema-per-tenant) architecture.

## 📁 Files Overview

| File | Purpose | Execute Order |
|------|---------|---------------|
| `00-init.sql` | Master initialization script | 1st |
| `01-global-schema.sql` | Global (public) schema tables | Auto (via init) |
| `02-tenant-schema-template.sql` | Per-tenant schema template (29 tables) | Per tenant |
| `03-functions.sql` | Helper functions for tenant management | Auto (via init) |
| `04-create-tenant.sh` | Bash script to create new tenant | As needed |
| `05-seed-data.sql` | Development seed data | Optional |

---

## 🚀 Quick Start

### Prerequisites

- PostgreSQL 15 or higher
- Database created: `phenix` (or your preferred name)
- PostgreSQL user with CREATE privileges

### 1. Initialize Database

```bash
# Navigate to schema directory
cd schema

# Run master initialization
psql -U postgres -d phenix -f 00-init.sql
```

This will:
- ✅ Create required extensions (uuid-ossp, pg_trgm)
- ✅ Create global schema (3 tables)
- ✅ Create helper functions

### 2. Create Your First Tenant

```bash
# Using the bash script (recommended)
./04-create-tenant.sh abc-insurance "ABC Insurance Company"

# Or manually
psql -U postgres -d phenix
```

```sql
-- Create tenant record
INSERT INTO public.tenants (slug, name, status)
VALUES ('abc-insurance', 'ABC Insurance Company', 'active');

-- Create schema
CREATE SCHEMA tenant_abc_insurance;

-- Set search path and execute template
SET search_path TO tenant_abc_insurance, public;
\i 02-tenant-schema-template.sql

-- Record schema
INSERT INTO public.tenant_schemas (tenant_id, schema_name, migrated_version)
SELECT id, 'tenant_abc_insurance', 1
FROM public.tenants WHERE slug = 'abc-insurance';
```

### 3. Verify Installation

```sql
-- List all tenants
SELECT * FROM list_all_tenant_schemas();

-- Check schema size
SELECT get_schema_size('tenant_abc_insurance');

-- Verify table count (should be 28)
SELECT count(*)
FROM information_schema.tables
WHERE table_schema = 'tenant_abc_insurance';
```

---

## 📊 Schema Structure

### Global Schema (public)

**3 Tables** - Cross-tenant data:

| Table | Purpose | Rows (est.) |
|-------|---------|-------------|
| `tenants` | Organization registry | 10-100 |
| `tenant_schemas` | Schema tracking | 10-100 |
| `audit_logs` | Global audit trail | Millions |

### Per-Tenant Schema (tenant_{slug})

**28 Tables** - Isolated tenant data:

**Authentication & Users (4 tables)**:
- `users` - Authenticated accounts
- `sessions` - JWT sessions
- `roles` - System roles
- `user_role` - User role assignments

**Claims Domain (7 tables)**:
- `claims` - Insurance claims
- `claim_items` - Individual items within claims
- `evidence` - Uploaded files (linked to claim items)
- `claim_timeline` - Audit trail
- `valuations` - Item valuations (linked to claim items)
- `item_evaluations` - Item evaluation results (linked to claim items)
- `user_claim_history` - Cross-case tracking

**Conversations (2 tables)**:
- `conversations` - Voice/chat sessions
- `conversation_messages` - Messages

**Agents (3 tables)**:
- `agents` - Agent registry
- `agent_prompts` - Versioned prompts
- `agent_decisions` - Decision index (GCS content)

**Policies & Categories (3 tables)**:
- `organizations` - Insurance orgs
- `org_policies` - Policy documents
- `item_categories` - Category taxonomy

**Claim Links & Analytics (2 tables)**:
- `claim_links` - Shareable claim access links
- `demo_access_logs` - Access tracking

**Total**: 3 global + 28 per-tenant = **31 tables per tenant**

---

## 🛠️ Helper Functions

### create_tenant_schema(slug)
Create new tenant schema with all tables.

```sql
SELECT create_tenant_schema('xyz-corp');
```

### get_tenant_schema(tenant_id)
Get schema name for tenant ID.

```sql
SELECT get_tenant_schema('550e8400-e29b-41d4-a716-446655440000');
```

### get_tenant_by_slug(slug)
Get tenant info by slug.

```sql
SELECT * FROM get_tenant_by_slug('abc-insurance');
```

### list_all_tenant_schemas()
List all tenant schemas with stats.

```sql
SELECT * FROM list_all_tenant_schemas();
```

### delete_tenant_schema(slug)
⚠️ **DESTRUCTIVE**: Delete tenant schema and data.

```sql
-- Backup first!
-- pg_dump -n tenant_abc_insurance > backup.sql

SELECT delete_tenant_schema('abc-insurance');
```

### validate_tenant_access(tenant_id, user_id)
Check if user has access to tenant.

```sql
SELECT validate_tenant_access('tenant-id', 'user-id');
```

### get_schema_size(schema_name)
Get total size of tenant schema.

```sql
SELECT get_schema_size('tenant_abc_insurance');
```

---

## 📝 Common Operations

### Creating Additional Tenants

```bash
# Create tenant via script
./04-create-tenant.sh def-company "DEF Company Ltd"
./04-create-tenant.sh xyz-corp "XYZ Corporation"

# Verify
psql -U postgres -d phenix -c "SELECT * FROM list_all_tenant_schemas();"
```

### Querying Tenant Data

```sql
-- Set search path to tenant schema
SET search_path TO tenant_abc_insurance;

-- Now queries use this schema
SELECT * FROM claims;
SELECT * FROM evidence;

-- Reset to public
SET search_path TO public;
```

### Backing Up Tenant Data

```bash
# Backup specific tenant schema
pg_dump -U postgres -d phenix -n tenant_abc_insurance -f abc_insurance_backup.sql

# Backup only data (no schema)
pg_dump -U postgres -d phenix -n tenant_abc_insurance --data-only -f abc_insurance_data.sql

# Backup entire database
pg_dump -U postgres -d phenix -f phenix_full_backup.sql
```

### Restoring Tenant Data

```bash
# Restore tenant schema
psql -U postgres -d phenix -f abc_insurance_backup.sql

# Restore only data
psql -U postgres -d phenix -f abc_insurance_data.sql
```

### Migrating Tenant to Different Database

```bash
# 1. Dump tenant schema
pg_dump -U postgres -h old-server -d phenix -n tenant_abc_insurance -f tenant.sql

# 2. Create tenant record on new server
psql -U postgres -h new-server -d phenix << EOF
INSERT INTO public.tenants (slug, name, status)
VALUES ('abc-insurance', 'ABC Insurance Company', 'active');
EOF

# 3. Restore schema on new server
psql -U postgres -h new-server -d phenix -f tenant.sql

# 4. Update tenant_schemas
psql -U postgres -h new-server -d phenix << EOF
INSERT INTO public.tenant_schemas (tenant_id, schema_name, migrated_version)
SELECT id, 'tenant_abc_insurance', 1
FROM public.tenants WHERE slug = 'abc-insurance';
EOF
```

---

## 🔍 Monitoring & Maintenance

### Schema Statistics

```sql
-- Tenant sizes
SELECT
  schema_name,
  pg_size_pretty(sum(pg_total_relation_size(schemaname||'.'||tablename))) as total_size
FROM pg_tables
WHERE schemaname LIKE 'tenant_%'
GROUP BY schemaname
ORDER BY sum(pg_total_relation_size(schemaname||'.'||tablename)) DESC;

-- Table counts per tenant
SELECT
  t.slug,
  ts.schema_name,
  (SELECT count(*) FROM information_schema.tables WHERE table_schema = ts.schema_name) as table_count
FROM public.tenants t
JOIN public.tenant_schemas ts ON t.id = ts.tenant_id
WHERE t.status = 'active';

-- Largest tables across all tenants
SELECT
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size
FROM pg_tables
WHERE schemaname LIKE 'tenant_%'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC
LIMIT 20;
```

### Index Usage

```sql
-- Check index usage in tenant schema
SET search_path TO tenant_abc_insurance;

SELECT
  schemaname,
  tablename,
  indexname,
  idx_scan as index_scans,
  pg_size_pretty(pg_relation_size(indexrelid)) as index_size
FROM pg_stat_user_indexes
ORDER BY idx_scan DESC;
```

### Vacuum & Analyze

```sql
-- Vacuum tenant schema
SET search_path TO tenant_abc_insurance;
VACUUM ANALYZE;

-- Vacuum all tenant schemas
DO $$
DECLARE
  schema_rec RECORD;
BEGIN
  FOR schema_rec IN
    SELECT schema_name FROM public.tenant_schemas
  LOOP
    EXECUTE format('SET search_path TO %I', schema_rec.schema_name);
    EXECUTE 'VACUUM ANALYZE';
  END LOOP;
END $$;
```

---

## 🧪 Development & Testing

### Seed Data

```bash
# Load development seed data
psql -U postgres -d phenix -f 05-seed-data.sql
```

This creates:
- 2 demo tenants
- Sample users (admin + regular)
- Sample claims with evidence
- Agent configurations
- Policy documents

### Reset Development Database

```bash
# WARNING: Destroys all data!

# Drop database
psql -U postgres -c "DROP DATABASE phenix;"

# Recreate
psql -U postgres -c "CREATE DATABASE phenix;"

# Reinitialize
psql -U postgres -d phenix -f 00-init.sql

# Recreate tenants
./04-create-tenant.sh test-tenant "Test Tenant"

# Load seed data
psql -U postgres -d phenix -f 05-seed-data.sql
```

---

## 📋 Schema Validation

### Post-Installation Checks

```sql
-- 1. Verify extensions
SELECT * FROM pg_extension WHERE extname IN ('uuid-ossp', 'pg_trgm');

-- 2. Verify global tables
SELECT tablename FROM pg_tables WHERE schemaname = 'public'
AND tablename IN ('tenants', 'tenant_schemas', 'audit_logs');

-- 3. Verify functions
SELECT proname FROM pg_proc WHERE proname LIKE '%tenant%';

-- 4. Verify tenant schema structure
SET search_path TO tenant_abc_insurance;
SELECT count(*) FROM information_schema.tables WHERE table_schema = 'tenant_abc_insurance';
-- Should return 28

-- 5. Verify foreign keys
SELECT
  tc.table_name,
  kcu.column_name,
  ccu.table_name AS foreign_table_name,
  ccu.column_name AS foreign_column_name
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
  ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
  ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
  AND tc.table_schema = 'tenant_abc_insurance';
```

---

## 🚨 Troubleshooting

### Issue: "Schema already exists"

```sql
-- Check if schema exists
SELECT schema_name FROM information_schema.schemata WHERE schema_name = 'tenant_abc_insurance';

-- If orphaned (no tenant record), delete it
DROP SCHEMA tenant_abc_insurance CASCADE;

-- Then recreate
./04-create-tenant.sh abc-insurance "ABC Insurance Company"
```

### Issue: "Function update_updated_at_column does not exist"

```sql
-- Recreate function
\i 03-functions.sql

-- Or create manually
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

### Issue: "Permission denied for schema tenant_xxx"

```sql
-- Grant permissions to user
GRANT USAGE ON SCHEMA tenant_abc_insurance TO your_app_user;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA tenant_abc_insurance TO your_app_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA tenant_abc_insurance TO your_app_user;
```

---

## 📚 References

- [Multi-Tenancy Architecture](../docs/MULTI_TENANCY.md) - Complete guide to schema-per-tenant
- [Database Schema Documentation](../docs/DATABASE_SCHEMA.md) - ERD and table details
- [Backend Plan](../docs/architecture/PHENIX_BACKEND_PLAN.md) - Overall architecture
- [Development Guide](../docs/DEVELOPMENT.md) - Development workflow

---

## 🔐 Security Considerations

1. **Connection Strings**: Store in environment variables, never commit
2. **Passwords**: Use strong passwords for database users
3. **Permissions**: Grant minimum required privileges to application users
4. **Backups**: Regular automated backups to GCS/S3
5. **Audit Logs**: Monitor `public.audit_logs` for suspicious activity
6. **SSL**: Use SSL connections in production

---

## 📊 Performance Tips

1. **Indexes**: All foreign keys are indexed automatically
2. **Connection Pooling**: Use connection pooling (PgBouncer or built-in)
3. **Search Path**: Set once per connection, not per query
4. **Prepared Statements**: Use for frequently executed queries
5. **Partitioning**: Consider partitioning `audit_logs` by date if volume is high
6. **Vacuum**: Run VACUUM ANALYZE regularly (auto-vacuum should handle this)

---

## 🎯 Production Checklist

Before deploying to production:

- [ ] Backup strategy configured (daily full, hourly incremental)
- [ ] Monitoring alerts set up (disk space, slow queries, errors)
- [ ] SSL/TLS enabled for all connections
- [ ] Connection pooling configured
- [ ] Read replicas set up (if needed)
- [ ] Disaster recovery plan documented
- [ ] Access controls reviewed (principle of least privilege)
- [ ] Audit logging enabled and monitored

---

## 📞 Support

For issues or questions:
1. Check [Troubleshooting](#-troubleshooting) section
2. Review [Documentation](../docs/)
3. Contact DevOps team

---

**Version**: 1.0.0
**Last Updated**: 2024-10-30
**Maintainer**: Phenix Backend Team
