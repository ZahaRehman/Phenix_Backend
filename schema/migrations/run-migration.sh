#!/bin/bash
# ============================================
# PHENIX BACKEND - RUN MIGRATION SCRIPT
# ============================================
# This script runs a migration for all tenant schemas
# Usage: ./run-migration.sh <migration-file>
# Example: ./run-migration.sh update-conversations-table.sql
# ============================================

# set -e removed for manual error handling in loops
set +e

# Check arguments
if [ "$#" -ne 1 ]; then
    echo "Usage: $0 <migration-file>"
    echo "Example: $0 update-conversations-table.sql"
    exit 1
fi

MIGRATION_FILE=$1

# Check if migration file exists
if [ ! -f "$MIGRATION_FILE" ]; then
    echo "Error: Migration file '$MIGRATION_FILE' not found"
    exit 1
fi

# Database connection - support both DATABASE_URL and individual variables
if [ -z "$DATABASE_URL" ]; then
  DB_HOST=${DB_HOST:-localhost}
  DB_PORT=${DB_PORT:-5434}
  DB_NAME=${DB_NAME:-phenix}
  DB_USER=${DB_USER:-postgres}
  DB_PASSWORD=${DB_PASSWORD:-postgres}
  export PGPASSWORD=$DB_PASSWORD
  PSQL_CMD="psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME"
else
  # Remove Prisma-specific query parameters (schema=) from DATABASE_URL for psql
  CLEAN_DB_URL=$(echo "$DATABASE_URL" | sed 's/?schema=[^&]*//' | sed 's/&schema=[^&]*//')
  PSQL_CMD="psql $CLEAN_DB_URL"
fi

echo "================================================"
echo "Running migration: $MIGRATION_FILE"
echo "================================================"
echo ""

# Get all tenant schemas
echo "Step 1: Fetching tenant schemas..."
SCHEMAS=$($PSQL_CMD -t -c "SELECT schema_name FROM public.tenant_schemas ORDER BY schema_name;")

if [ -z "$SCHEMAS" ]; then
    echo "  ⚠ No tenant schemas found"
    echo "  Migration will be skipped (no tenants to migrate)"
    exit 0
fi

SCHEMA_COUNT=$(echo "$SCHEMAS" | grep -v '^$' | wc -l | tr -d ' ')
echo "  ✓ Found $SCHEMA_COUNT tenant schema(s)"
echo ""

# Run migration for each schema
SUCCESS_COUNT=0
FAILED_COUNT=0
FAILED_SCHEMAS=()

for SCHEMA in $SCHEMAS; do
    SCHEMA=$(echo $SCHEMA | tr -d ' ')
    if [ -z "$SCHEMA" ]; then
        continue
    fi
    
    echo "Step 2: Running migration for schema: $SCHEMA"
    
    # Run migration with search_path set to the tenant schema
    if $PSQL_CMD -v ON_ERROR_STOP=1 << EOF
SET search_path TO $SCHEMA, public;
\i $MIGRATION_FILE
EOF
    then
        echo "  ✓ Migration completed for $SCHEMA"
        ((SUCCESS_COUNT++))
    else
        echo "  ✗ Migration failed for $SCHEMA"
        FAILED_SCHEMAS+=("$SCHEMA")
        ((FAILED_COUNT++))
    fi
    echo ""
done

# Summary
echo "================================================"
echo "Migration Summary"
echo "================================================"
echo "Total schemas: $SCHEMA_COUNT"
echo "Successful: $SUCCESS_COUNT"
echo "Failed: $FAILED_COUNT"
echo ""

if [ $FAILED_COUNT -gt 0 ]; then
    echo "Failed schemas:"
    for SCHEMA in "${FAILED_SCHEMAS[@]}"; do
        echo "  - $SCHEMA"
    done
    echo ""
    exit 1
else
    echo "✓ All migrations completed successfully!"
    echo ""
    exit 0
fi

