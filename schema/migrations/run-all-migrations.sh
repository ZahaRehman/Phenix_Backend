#!/bin/bash
# ============================================
# PHENIX BACKEND - RUN ALL MIGRATIONS
# ============================================
# This script runs all pending migrations for all tenant schemas
# Migrations are run in order based on file naming
# Usage: ./run-all-migrations.sh
# ============================================

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

echo "================================================"
echo "Running all database migrations"
echo "================================================"
echo ""

# Define migrations in order (add new migrations here)
MIGRATIONS=(
    "HOTFIX_ensure_columns.sql"
    "add-keycloak-id-to-users.sql"
    "seed-default-roles.sql"
    "add-ai-intake-fields-to-claims.sql"
)

TOTAL_MIGRATIONS=${#MIGRATIONS[@]}
SUCCESS_COUNT=0
FAILED_COUNT=0
FAILED_MIGRATIONS=()

echo "Found $TOTAL_MIGRATIONS migration(s) to run"
echo ""

for MIGRATION in "${MIGRATIONS[@]}"; do
    if [ ! -f "$MIGRATION" ]; then
        echo "⚠ Warning: Migration file '$MIGRATION' not found, skipping..."
        continue
    fi
    
    echo "Running migration: $MIGRATION"
    echo "----------------------------------------"
    
    if ./run-migration.sh "$MIGRATION"; then
        echo "✓ Migration '$MIGRATION' completed successfully"
        ((SUCCESS_COUNT++))
    else
        echo "✗ Migration '$MIGRATION' failed"
        FAILED_MIGRATIONS+=("$MIGRATION")
        ((FAILED_COUNT++))
    fi
    echo ""
done

# Summary
echo "================================================"
echo "Migration Summary"
echo "================================================"
echo "Total migrations: $TOTAL_MIGRATIONS"
echo "Successful: $SUCCESS_COUNT"
echo "Failed: $FAILED_COUNT"
echo ""

if [ $FAILED_COUNT -gt 0 ]; then
    echo "Failed migrations:"
    for MIGRATION in "${FAILED_MIGRATIONS[@]}"; do
        echo "  - $MIGRATION"
    done
    echo ""
    exit 1
else
    echo "✓ All migrations completed successfully!"
    echo ""
    exit 0
fi

