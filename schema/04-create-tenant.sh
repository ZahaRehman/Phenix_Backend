#!/bin/bash
# ============================================
# PHENIX BACKEND - CREATE TENANT SCRIPT
# ============================================
# This script creates a new tenant with schema
# Usage: ./04-create-tenant.sh <tenant-slug> <tenant-name>
# Example: ./04-create-tenant.sh abc-insurance "ABC Insurance Company"
# ============================================

set -e

# Check arguments
if [ "$#" -ne 2 ]; then
    echo "Usage: $0 <tenant-slug> <tenant-name>"
    echo "Example: $0 abc-insurance \"ABC Insurance Company\""
    exit 1
fi

TENANT_SLUG=$1
TENANT_NAME=$2
SCHEMA_NAME="tenant_$(echo $TENANT_SLUG | tr '-' '_')"

echo "================================================"
echo "Creating new tenant"
echo "================================================"
echo "Slug: $TENANT_SLUG"
echo "Name: $TENANT_NAME"
echo "Schema: $SCHEMA_NAME"
echo ""

# Database connection (customize these)
DB_HOST=${DB_HOST:-localhost}
DB_PORT=${DB_PORT:-5432}
DB_NAME=${DB_NAME:-phenix}
DB_USER=${DB_USER:-postgres}

echo "Step 1: Creating tenant record..."

# Create tenant in public.tenants
psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME << EOF
INSERT INTO public.tenants (slug, name, status)
VALUES ('$TENANT_SLUG', '$TENANT_NAME', 'active')
ON CONFLICT (slug) DO NOTHING;
EOF

echo "  ✓ Tenant record created"
echo ""

echo "Step 2: Creating tenant schema..."

# Create schema
psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME << EOF
CREATE SCHEMA IF NOT EXISTS $SCHEMA_NAME;
EOF

echo "  ✓ Schema created: $SCHEMA_NAME"
echo ""

echo "Step 3: Creating tables in tenant schema..."

# Set search path and execute tenant template
psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME << EOF
SET search_path TO $SCHEMA_NAME, public;
\i 02-tenant-schema-template.sql
EOF

echo "  ✓ Tables created (29 tables)"
echo ""

echo "Step 4: Recording schema in tenant_schemas..."

# Record in tenant_schemas
psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME << EOF
INSERT INTO public.tenant_schemas (tenant_id, schema_name, migrated_version)
SELECT id, '$SCHEMA_NAME', 1
FROM public.tenants
WHERE slug = '$TENANT_SLUG'
ON CONFLICT (schema_name) DO NOTHING;
EOF

echo "  ✓ Schema recorded"
echo ""

echo "================================================"
echo "Tenant created successfully!"
echo ""
echo "Verification:"
psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME << EOF
SELECT * FROM list_all_tenant_schemas() WHERE tenant_slug = '$TENANT_SLUG';
EOF

echo ""
echo "================================================"
