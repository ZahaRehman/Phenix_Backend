-- ============================================
-- PHENIX BACKEND - HELPER FUNCTIONS
-- ============================================
-- PostgreSQL functions for tenant management
-- Version: 1.0.0
-- Created: 2024-10-30
-- ============================================

-- ============================================
-- FUNCTION: create_tenant_schema
-- Purpose: Create new tenant schema with all tables
-- Usage: SELECT create_tenant_schema('abc-insurance');
-- ============================================

CREATE OR REPLACE FUNCTION create_tenant_schema(p_tenant_slug TEXT)
RETURNS TEXT AS $$
DECLARE
    v_schema_name TEXT;
    v_tenant_id UUID;
BEGIN
    -- Generate schema name
    v_schema_name := 'tenant_' || replace(p_tenant_slug, '-', '_');

    -- Check if tenant exists
    SELECT id INTO v_tenant_id
    FROM public.tenants
    WHERE slug = p_tenant_slug;

    IF v_tenant_id IS NULL THEN
        RAISE EXCEPTION 'Tenant with slug % does not exist', p_tenant_slug;
    END IF;

    -- Check if schema already exists
    IF EXISTS (
        SELECT 1 FROM information_schema.schemata
        WHERE schema_name = v_schema_name
    ) THEN
        RAISE EXCEPTION 'Schema % already exists', v_schema_name;
    END IF;

    -- Create schema
    EXECUTE format('CREATE SCHEMA %I', v_schema_name);

    -- Set search path to new schema
    EXECUTE format('SET search_path TO %I', v_schema_name);

    -- Execute tenant schema template
    -- Note: This should be called from application code that reads 02-tenant-schema-template.sql

    -- Record schema creation
    INSERT INTO public.tenant_schemas (tenant_id, schema_name, migrated_version)
    VALUES (v_tenant_id, v_schema_name, 0);

    -- Reset search path
    SET search_path TO public;

    RETURN format('Created schema %s for tenant %s', v_schema_name, p_tenant_slug);
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION create_tenant_schema IS 'Create new tenant schema and record in tenant_schemas table';

-- ============================================
-- FUNCTION: get_tenant_schema
-- Purpose: Get schema name for a tenant ID
-- Usage: SELECT get_tenant_schema('550e8400-e29b-41d4-a716-446655440000');
-- ============================================

CREATE OR REPLACE FUNCTION get_tenant_schema(p_tenant_id UUID)
RETURNS TEXT AS $$
DECLARE
    v_schema_name TEXT;
BEGIN
    SELECT schema_name INTO v_schema_name
    FROM public.tenant_schemas
    WHERE tenant_id = p_tenant_id;

    IF v_schema_name IS NULL THEN
        RAISE EXCEPTION 'No schema found for tenant %', p_tenant_id;
    END IF;

    RETURN v_schema_name;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION get_tenant_schema IS 'Get schema name for a tenant ID';

-- ============================================
-- FUNCTION: get_tenant_by_slug
-- Purpose: Get tenant ID and schema by slug
-- Usage: SELECT * FROM get_tenant_by_slug('abc-insurance');
-- ============================================

CREATE OR REPLACE FUNCTION get_tenant_by_slug(p_slug TEXT)
RETURNS TABLE (
    tenant_id UUID,
    tenant_name TEXT,
    schema_name TEXT,
    tenant_status TEXT
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        t.id,
        t.name,
        ts.schema_name,
        t.status
    FROM public.tenants t
    JOIN public.tenant_schemas ts ON t.id = ts.tenant_id
    WHERE t.slug = p_slug;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION get_tenant_by_slug IS 'Get tenant information by slug';

-- ============================================
-- FUNCTION: list_all_tenant_schemas
-- Purpose: List all tenant schemas with stats
-- Usage: SELECT * FROM list_all_tenant_schemas();
-- ============================================

CREATE OR REPLACE FUNCTION list_all_tenant_schemas()
RETURNS TABLE (
    tenant_id UUID,
    tenant_slug TEXT,
    tenant_name TEXT,
    schema_name TEXT,
    migrated_version INTEGER,
    table_count BIGINT,
    created_at TIMESTAMPTZ
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        t.id,
        t.slug,
        t.name,
        ts.schema_name,
        ts.migrated_version,
        (SELECT count(*)
         FROM information_schema.tables
         WHERE table_schema = ts.schema_name) AS table_count,
        ts.created_at
    FROM public.tenants t
    JOIN public.tenant_schemas ts ON t.id = ts.tenant_id
    WHERE t.status = 'active'
    ORDER BY ts.created_at DESC;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION list_all_tenant_schemas IS 'List all active tenant schemas with statistics';

-- ============================================
-- FUNCTION: delete_tenant_schema
-- Purpose: Safely delete a tenant schema (with backup recommendation)
-- Usage: SELECT delete_tenant_schema('abc-insurance');
-- ============================================

CREATE OR REPLACE FUNCTION delete_tenant_schema(p_tenant_slug TEXT)
RETURNS TEXT AS $$
DECLARE
    v_schema_name TEXT;
    v_tenant_id UUID;
BEGIN
    -- Get tenant info
    SELECT id INTO v_tenant_id
    FROM public.tenants
    WHERE slug = p_tenant_slug;

    IF v_tenant_id IS NULL THEN
        RAISE EXCEPTION 'Tenant with slug % does not exist', p_tenant_slug;
    END IF;

    SELECT schema_name INTO v_schema_name
    FROM public.tenant_schemas
    WHERE tenant_id = v_tenant_id;

    IF v_schema_name IS NULL THEN
        RAISE EXCEPTION 'No schema found for tenant %', p_tenant_slug;
    END IF;

    -- WARNING: This will delete all data!
    -- Recommend backing up first using: pg_dump -n schema_name

    -- Drop schema with CASCADE
    EXECUTE format('DROP SCHEMA IF EXISTS %I CASCADE', v_schema_name);

    -- Delete from tenant_schemas
    DELETE FROM public.tenant_schemas WHERE tenant_id = v_tenant_id;

    -- Mark tenant as deleted
    UPDATE public.tenants
    SET status = 'deleted', updated_at = NOW()
    WHERE id = v_tenant_id;

    RETURN format('Deleted schema %s for tenant %s', v_schema_name, p_tenant_slug);
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION delete_tenant_schema IS 'Delete tenant schema (WARNING: Destructive operation!)';

-- ============================================
-- FUNCTION: validate_tenant_access
-- Purpose: Check if user has access to tenant
-- Usage: SELECT validate_tenant_access('tenant-id', 'user-id');
-- ============================================

CREATE OR REPLACE FUNCTION validate_tenant_access(
    p_tenant_id UUID,
    p_user_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
    v_schema_name TEXT;
    v_user_exists BOOLEAN;
BEGIN
    -- Get schema name
    SELECT schema_name INTO v_schema_name
    FROM public.tenant_schemas
    WHERE tenant_id = p_tenant_id;

    IF v_schema_name IS NULL THEN
        RETURN FALSE;
    END IF;

    -- Check if user exists in tenant schema
    EXECUTE format(
        'SELECT EXISTS(SELECT 1 FROM %I.users WHERE id = $1)',
        v_schema_name
    ) INTO v_user_exists USING p_user_id;

    RETURN v_user_exists;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION validate_tenant_access IS 'Validate if user has access to tenant';

-- ============================================
-- FUNCTION: get_schema_size
-- Purpose: Get size of a tenant schema
-- Usage: SELECT get_schema_size('tenant_abc_insurance');
-- ============================================

CREATE OR REPLACE FUNCTION get_schema_size(p_schema_name TEXT)
RETURNS TEXT AS $$
DECLARE
    v_size BIGINT;
BEGIN
    SELECT sum(pg_total_relation_size(schemaname||'.'||tablename))
    INTO v_size
    FROM pg_tables
    WHERE schemaname = p_schema_name;

    RETURN pg_size_pretty(v_size);
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION get_schema_size IS 'Get total size of tenant schema';

-- ============================================
-- Helper Functions Complete
-- ============================================
