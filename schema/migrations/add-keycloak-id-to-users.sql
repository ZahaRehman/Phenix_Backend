-- Migration: Add keycloak_id column to users table
-- This migration adds the keycloak_id column to link local users with Keycloak users
-- Run this in each tenant schema

-- Add keycloak_id column
ALTER TABLE users ADD COLUMN IF NOT EXISTS keycloak_id TEXT;

-- Create index for lookups
CREATE INDEX IF NOT EXISTS idx_users_keycloak_id ON users(keycloak_id) WHERE keycloak_id IS NOT NULL;

-- Add comment
COMMENT ON COLUMN users.keycloak_id IS 'Keycloak user ID (sub claim) - links local user to Keycloak user';

