#!/bin/bash
# ============================================
# PHENIX BACKEND - MASTER INITIALIZATION SCRIPT
# ============================================
# This script initializes the complete database
# Run this on a fresh PostgreSQL 15+ database
# Usage: ./00-init.sh
# ============================================

set -e

echo "================================================"
echo "Phenix Backend - Database Initialization"
echo "================================================"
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

echo "Step 1: Verifying database connection..."
$PSQL_CMD -c "SELECT current_database();" > /dev/null
echo "  ✓ Connected to database"
echo ""

echo "Step 2: Creating extensions..."

$PSQL_CMD << EOF
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
EOF

echo "  ✓ uuid-ossp extension created"
echo "  ✓ pg_trgm extension created (for text search)"
echo ""

echo "Step 3: Creating global schema..."

$PSQL_CMD -f "$SCRIPT_DIR/01-global-schema.sql" || {
  echo "  ⚠ Some objects may already exist (this is normal if re-running)"
}

echo "  ✓ Global schema created (tenants, tenant_schemas, audit_logs)"
echo ""

echo "Step 4: Creating helper functions..."

$PSQL_CMD -f "$SCRIPT_DIR/03-functions.sql" || {
  echo "  ⚠ Some functions may already exist (this is normal if re-running)"
}

echo "  ✓ Helper functions created"
echo ""

echo "================================================"
echo "Database initialization complete!"
echo ""
echo "Next steps:"
echo "1. Create a tenant: INSERT INTO tenants ..."
echo "2. Create tenant schema: Use 04-create-tenant.sh script"
echo "3. Verify: SELECT * FROM list_all_tenant_schemas();"
echo "================================================"
echo ""

