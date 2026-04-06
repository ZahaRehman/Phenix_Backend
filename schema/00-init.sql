-- ============================================
-- PHENIX BACKEND - MASTER INITIALIZATION SCRIPT
-- ============================================
-- This script initializes the complete database
-- Run this on a fresh PostgreSQL 15+ database
-- Version: 1.0.0
-- Created: 2024-10-30
-- ============================================

\echo '================================================'
\echo 'Phenix Backend - Database Initialization'
\echo '================================================'
\echo ''

-- Ensure we're using the correct database
SELECT current_database();

\echo ''
\echo 'Step 1: Creating extensions...'
\echo ''

-- Create required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
\echo '  ✓ uuid-ossp extension created'

CREATE EXTENSION IF NOT EXISTS "pg_trgm";
\echo '  ✓ pg_trgm extension created (for text search)'

\echo ''
\echo 'Step 2: Creating global schema...'
\echo ''

-- Execute global schema
\i 01-global-schema.sql
\echo '  ✓ Global schema created (tenants, tenant_schemas, audit_logs)'

\echo ''
\echo 'Step 3: Creating helper functions...'
\echo ''

-- Execute functions
\i 03-functions.sql
\echo '  ✓ Helper functions created'

\echo ''
\echo '================================================'
\echo 'Database initialization complete!'
\echo ''
\echo 'Next steps:'
\echo '1. Create a tenant: INSERT INTO tenants ...'
\echo '2. Create tenant schema: Use 04-create-tenant.sh script'
\echo '3. Verify: SELECT * FROM list_all_tenant_schemas();'
\echo '================================================'
\echo ''
