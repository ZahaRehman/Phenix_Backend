-- ============================================
-- MIGRATION: Seed Default Roles
-- ============================================
-- This migration seeds the default roles (admin, staff, user)
-- into all existing tenant schemas.
-- 
-- This migration is idempotent - safe to run multiple times.
-- It will update role descriptions if roles already exist.
-- ============================================

-- Insert default roles
INSERT INTO roles (name, description) VALUES
  ('admin', 'Administrator with full access to all features and settings'),
  ('staff', 'Staff member with elevated permissions for claim processing'),
  ('user', 'Regular user with standard access to submit and view claims')
ON CONFLICT (name) DO UPDATE
  SET description = EXCLUDED.description,
      updated_at = NOW();

-- Verify seeding
SELECT 
  name,
  description,
  created_at
FROM roles
ORDER BY 
  CASE name
    WHEN 'admin' THEN 1
    WHEN 'staff' THEN 2
    WHEN 'user' THEN 3
  END;

