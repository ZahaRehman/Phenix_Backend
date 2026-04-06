-- ============================================
-- PHENIX BACKEND - SEED INSURANCE-CLAIMS TENANT
-- ============================================
-- This script creates the insurance-claims tenant
-- and its schema with all required tables
-- Version: 1.0.0
-- ============================================

\echo '================================================'
\echo 'Creating insurance-claims tenant...'
\echo '================================================'
\echo ''

-- ============================================
-- CREATE TENANT RECORD
-- ============================================

\echo 'Step 1: Creating tenant record...'

INSERT INTO public.tenants (slug, name, config, status) VALUES
  ('insurance-claims', 'Insurance Claims', 
   '{"max_users": 100, "features": ["voice_ai", "admin_guidance", "analytics"]}'::jsonb,
   'active')
ON CONFLICT (slug) DO NOTHING;

\echo '  ✓ Tenant record created'
\echo ''

-- ============================================
-- CREATE TENANT SCHEMA
-- ============================================

\echo 'Step 2: Creating tenant schema...'

CREATE SCHEMA IF NOT EXISTS tenant_insurance_claims;

\echo '  ✓ Schema created: tenant_insurance_claims'
\echo ''

-- ============================================
-- CREATE TABLES IN TENANT SCHEMA
-- ============================================

\echo 'Step 3: Creating tables in tenant schema...'

SET search_path TO tenant_insurance_claims, public;

\i 02-tenant-schema-template.sql

\echo '  ✓ All tables created (28 tables)'
\echo ''

-- ============================================
-- RECORD SCHEMA IN tenant_schemas
-- ============================================

\echo 'Step 4: Recording schema in tenant_schemas...'

SET search_path TO public;

INSERT INTO public.tenant_schemas (tenant_id, schema_name, migrated_version)
SELECT id, 'tenant_insurance_claims', 1
FROM public.tenants WHERE slug = 'insurance-claims'
ON CONFLICT (schema_name) DO NOTHING;

\echo '  ✓ Schema recorded'
\echo ''

\echo '================================================'
\echo 'Tenant insurance-claims created successfully!'
\echo '================================================'
\echo ''

