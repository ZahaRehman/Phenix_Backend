-- Migration: Update sessions table for Keycloak integration
-- This migration updates the sessions table to support Keycloak session tracking
-- Run this in each tenant schema

-- Add Keycloak-specific fields
ALTER TABLE sessions 
  ADD COLUMN IF NOT EXISTS keycloak_session_id TEXT,
  ADD COLUMN IF NOT EXISTS keycloak_refresh_token_hash TEXT,
  ADD COLUMN IF NOT EXISTS device_info JSONB DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS last_activity TIMESTAMPTZ DEFAULT NOW();

-- Migrate existing refresh_token_hash to keycloak_refresh_token_hash if needed
-- (Keep both for backward compatibility during transition)
UPDATE sessions 
SET keycloak_refresh_token_hash = refresh_token_hash 
WHERE keycloak_refresh_token_hash IS NULL AND refresh_token_hash IS NOT NULL;

-- Create indexes for new fields
CREATE INDEX IF NOT EXISTS idx_sessions_keycloak_session ON sessions(keycloak_session_id) WHERE keycloak_session_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_sessions_keycloak_refresh_token ON sessions(keycloak_refresh_token_hash) WHERE keycloak_refresh_token_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_sessions_is_active ON sessions(is_active) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_sessions_last_activity ON sessions(last_activity DESC);

-- Add comments
COMMENT ON COLUMN sessions.keycloak_session_id IS 'Keycloak session ID (sid claim from token) - links to Keycloak session';
COMMENT ON COLUMN sessions.keycloak_refresh_token_hash IS 'SHA-256 hash of Keycloak refresh token for tracking and lookup';
COMMENT ON COLUMN sessions.device_info IS 'Device fingerprinting data (browser, OS, screen resolution, timezone, etc.)';
COMMENT ON COLUMN sessions.is_active IS 'Can be revoked locally (Keycloak token may still be valid)';
COMMENT ON COLUMN sessions.last_activity IS 'Last token refresh or activity timestamp';

-- Update table comment
COMMENT ON TABLE sessions IS 'Session audit trail - Keycloak handles authentication, we track for audit/analytics/security';

