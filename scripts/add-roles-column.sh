#!/bin/bash
# ============================================
# PHENIX BACKEND - ADD ROLES COLUMN SCRIPT
# ============================================
# Adds the roles column to existing tenant schemas
# Usage: ./scripts/add-roles-column.sh [tenant-slug]
# Example: ./scripts/add-roles-column.sh test-tenant
# ============================================

set -e

# Get tenant slug from argument or use default
TENANT_SLUG=${1:-test-tenant}
SCHEMA_NAME="tenant_$(echo $TENANT_SLUG | tr '-' '_')"

echo "================================================"
echo "Adding roles column to users table"
echo "================================================"
echo "Tenant Slug: $TENANT_SLUG"
echo "Schema: $SCHEMA_NAME"
echo ""

# Database connection (from docker-compose or .env)
DB_HOST=${DB_HOST:-localhost}
DB_PORT=${DB_PORT:-5432}
DB_NAME=${DB_NAME:-phenix}
DB_USER=${DB_USER:-postgres}

# Check if running in docker-compose
if [ -f docker-compose.yml ]; then
  echo "Detected docker-compose environment"
  echo "Running SQL via docker exec..."
  echo ""
  
  docker-compose exec -T postgres psql -U $DB_USER -d $DB_NAME << EOF
SET search_path TO $SCHEMA_NAME, public;

ALTER TABLE users 
ADD COLUMN IF NOT EXISTS roles JSONB DEFAULT '["user"]';

COMMENT ON COLUMN users.roles IS 'User roles array (JSONB, e.g., ["user", "admin"])';

-- Verify the column was added
SELECT column_name, data_type, column_default 
FROM information_schema.columns 
WHERE table_name = 'users' AND column_name = 'roles';
EOF

  echo ""
  echo "✅ Roles column added to $SCHEMA_NAME schema"
else
  echo "Running SQL directly..."
  echo ""
  
  psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME << EOF
SET search_path TO $SCHEMA_NAME, public;

ALTER TABLE users 
ADD COLUMN IF NOT EXISTS roles JSONB DEFAULT '["user"]';

COMMENT ON COLUMN users.roles IS 'User roles array (JSONB, e.g., ["user", "admin"])';

-- Verify the column was added
SELECT column_name, data_type, column_default 
FROM information_schema.columns 
WHERE table_name = 'users' AND column_name = 'roles';
EOF

  echo ""
  echo "✅ Roles column added to $SCHEMA_NAME schema"
fi

echo ""
echo "================================================"
echo "Done!"
echo "================================================"

