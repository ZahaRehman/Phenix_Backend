#!/bin/bash
# ============================================
# PHENIX BACKEND - SEED INSURANCE-CLAIMS TENANT
# ============================================
# This script creates the insurance-claims tenant
# and its schema with all required tables
# Usage: ./06-seed-insurance-claims-tenant.sh
# ============================================

set -e

TENANT_SLUG="insurance-claims"
TENANT_NAME="Insurance Claims"
SCHEMA_NAME="tenant_insurance_claims"

echo "================================================"
echo "Creating insurance-claims tenant..."
echo "================================================"
echo "Slug: $TENANT_SLUG"
echo "Name: $TENANT_NAME"
echo "Schema: $SCHEMA_NAME"
echo ""

# Get script directory
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

# Database connection from DATABASE_URL or environment variables
if [ -z "$DATABASE_URL" ]; then
  DB_HOST=${DB_HOST:-localhost}
  DB_PORT=${DB_PORT:-5432}
  DB_NAME=${DB_NAME:-phenix}
  DB_USER=${DB_USER:-postgres}
  PSQL_CMD="psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME"
else
  # Remove Prisma-specific query parameters (schema=) from DATABASE_URL for psql
  CLEAN_DB_URL=$(echo "$DATABASE_URL" | sed 's/?schema=[^&]*//' | sed 's/&schema=[^&]*//')
  PSQL_CMD="psql $CLEAN_DB_URL"
fi

echo "Step 1: Creating tenant record..."

$PSQL_CMD << EOF
INSERT INTO public.tenants (slug, name, config, status) VALUES
  ('$TENANT_SLUG', '$TENANT_NAME', 
   '{"max_users": 100, "features": ["voice_ai", "admin_guidance", "analytics"]}'::jsonb,
   'active')
ON CONFLICT (slug) DO NOTHING;
EOF

echo "  ✓ Tenant record created"
echo ""

echo "Step 2: Creating tenant schema..."

$PSQL_CMD << EOF
CREATE SCHEMA IF NOT EXISTS $SCHEMA_NAME;
EOF

echo "  ✓ Schema created: $SCHEMA_NAME"
echo ""

echo "Step 3: Creating tables in tenant schema..."

{
  echo "SET search_path TO $SCHEMA_NAME, public;"
  cat "$SCRIPT_DIR/02-tenant-schema-template.sql"
} | $PSQL_CMD

echo "  ✓ All tables created (28 tables)"
echo ""

echo "Step 4: Recording schema in tenant_schemas..."

$PSQL_CMD << EOF
INSERT INTO public.tenant_schemas (tenant_id, schema_name, migrated_version)
SELECT id, '$SCHEMA_NAME', 1
FROM public.tenants WHERE slug = '$TENANT_SLUG'
ON CONFLICT (schema_name) DO NOTHING;
EOF

echo "  ✓ Schema recorded"
echo ""

echo "================================================"
echo "Tenant insurance-claims created successfully!"
echo "================================================"
echo ""

