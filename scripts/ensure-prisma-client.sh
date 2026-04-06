#!/bin/sh
# Ensure Prisma Client is generated before starting the app
# This script generates client from the existing schema.prisma file
# Note: We use raw SQL queries, so we don't need to pull schema from DB

set -e

echo "🔍 Checking Prisma schema..."

# Check if schema.prisma exists and has at least one model
if [ ! -f "prisma/schema.prisma" ]; then
  echo "❌ prisma/schema.prisma not found"
  exit 1
fi

# Verify schema has at least one model (required for Prisma Client generation)
if ! grep -q "^model " prisma/schema.prisma; then
  echo "⚠️  No models found in schema.prisma - adding placeholder model"
  cat >> prisma/schema.prisma << 'EOF'

// Minimal placeholder model for Prisma Client generation
model Placeholder {
  id Int @id @default(autoincrement())
}
EOF
fi

# Generate Prisma Client
if prisma generate; then
  echo "✅ Prisma Client generated"
else
  echo "❌ Failed to generate Prisma Client - check schema.prisma for errors"
  exit 1
fi

