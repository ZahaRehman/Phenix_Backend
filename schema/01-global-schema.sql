-- ============================================
-- PHENIX BACKEND - GLOBAL SCHEMA (public)
-- ============================================
-- This schema contains cross-tenant tables
-- Version: 1.0.0
-- Created: 2024-10-30
-- ============================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm"; -- For text search

-- ============================================
-- TABLE: tenants
-- Purpose: Registry of all organizations
-- ============================================

CREATE TABLE IF NOT EXISTS public.tenants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  config JSONB DEFAULT '{}',
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'deleted')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE public.tenants IS 'Registry of all tenant organizations';
COMMENT ON COLUMN public.tenants.slug IS 'Subdomain identifier (e.g., abc-insurance)';
COMMENT ON COLUMN public.tenants.config IS 'Tenant-specific configuration: max_users, features, branding';
COMMENT ON COLUMN public.tenants.status IS 'active: operational | suspended: temporarily disabled | deleted: archived';

CREATE INDEX idx_tenants_slug ON public.tenants(slug);
CREATE INDEX idx_tenants_status ON public.tenants(status);

-- ============================================
-- TABLE: tenant_schemas
-- Purpose: Track created schemas and migration status
-- ============================================

CREATE TABLE IF NOT EXISTS public.tenant_schemas (
  id BIGSERIAL PRIMARY KEY,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  schema_name TEXT NOT NULL UNIQUE,
  migrated_version INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE public.tenant_schemas IS 'Track per-tenant schema creation and migration version';
COMMENT ON COLUMN public.tenant_schemas.schema_name IS 'PostgreSQL schema name (e.g., tenant_abc_insurance)';
COMMENT ON COLUMN public.tenant_schemas.migrated_version IS 'Latest applied migration version number';

CREATE INDEX idx_tenant_schemas_tenant ON public.tenant_schemas(tenant_id);
CREATE INDEX idx_tenant_schemas_schema_name ON public.tenant_schemas(schema_name);

-- ============================================
-- TABLE: audit_logs
-- Purpose: Global audit trail (Gold tier logging)
-- ============================================

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id BIGSERIAL PRIMARY KEY,
  tenant_id UUID NOT NULL,
  user_id UUID,
  action TEXT NOT NULL,
  resource_type TEXT,
  resource_id TEXT,
  changes JSONB,
  ip_address INET,
  correlation_id UUID,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE public.audit_logs IS 'Global audit trail for compliance (visible to super admin)';
COMMENT ON COLUMN public.audit_logs.action IS 'Action taken (e.g., claim.created, evidence.uploaded)';
COMMENT ON COLUMN public.audit_logs.resource_type IS 'Type of resource (claim, evidence, user)';
COMMENT ON COLUMN public.audit_logs.changes IS 'Before/after snapshot for audit';
COMMENT ON COLUMN public.audit_logs.correlation_id IS 'Trace request across system';

CREATE INDEX idx_audit_logs_tenant ON public.audit_logs(tenant_id);
CREATE INDEX idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX idx_audit_logs_correlation ON public.audit_logs(correlation_id);
CREATE INDEX idx_audit_logs_action ON public.audit_logs(action);
CREATE INDEX idx_audit_logs_resource ON public.audit_logs(resource_type, resource_id);

-- ============================================
-- FUNCTION: update_updated_at_column
-- Purpose: Automatically update updated_at timestamp
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger to tenants table
CREATE TRIGGER trigger_tenants_updated_at
    BEFORE UPDATE ON public.tenants
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- Global Schema Complete
-- ============================================
