-- ============================================
-- PHENIX BACKEND - SCHEMA VERIFICATION
-- ============================================
-- Run this script to verify schema installation
-- Usage: psql -U postgres -d phenix -f 99-verify-schema.sql
-- ============================================

\echo '================================================'
\echo 'Schema Verification'
\echo '================================================'
\echo ''

-- Check extensions
\echo 'Checking extensions...'
SELECT extname, extversion FROM pg_extension
WHERE extname IN ('uuid-ossp', 'pg_trgm')
ORDER BY extname;

\echo ''

-- Check global tables
\echo 'Checking global schema tables...'
SELECT tablename FROM pg_tables
WHERE schemaname = 'public'
AND tablename IN ('tenants', 'tenant_schemas', 'audit_logs')
ORDER BY tablename;

\echo ''

-- Check functions
\echo 'Checking helper functions...'
SELECT proname FROM pg_proc
WHERE proname LIKE '%tenant%'
AND pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
ORDER BY proname;

\echo ''

-- List all tenant schemas
\echo 'Listing tenant schemas...'
SELECT * FROM list_all_tenant_schemas();

\echo ''

-- For each tenant schema, verify table count
\echo 'Verifying table counts per tenant...'
SELECT
  schema_name,
  (SELECT count(*) FROM information_schema.tables WHERE table_schema = ts.schema_name) as table_count,
  CASE
    WHEN (SELECT count(*) FROM information_schema.tables WHERE table_schema = ts.schema_name) = 29
    THEN '✓ PASS'
    ELSE '✗ FAIL'
  END as status
FROM public.tenant_schemas ts;

\echo ''

-- Check indexes
\echo 'Checking index counts...'
SELECT
  schemaname,
  count(*) as index_count
FROM pg_indexes
WHERE schemaname LIKE 'tenant_%'
GROUP BY schemaname
ORDER BY schemaname;

\echo ''

-- Check foreign keys
\echo 'Checking foreign key constraints...'
SELECT
  tc.table_schema,
  count(*) as fk_count
FROM information_schema.table_constraints tc
WHERE tc.constraint_type = 'FOREIGN KEY'
  AND tc.table_schema LIKE 'tenant_%'
GROUP BY tc.table_schema
ORDER BY tc.table_schema;

\echo ''

-- Verify sample data (if seed data loaded)
\echo 'Checking for seed data...'
SELECT
  (SELECT count(*) FROM public.tenants) as tenants_count,
  (SELECT count(*) FROM public.audit_logs) as audit_logs_count;

\echo ''
\echo '================================================'
\echo 'Verification Complete'
\echo '================================================'
