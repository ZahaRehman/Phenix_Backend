-- ============================================
-- MIGRATION: Migrate to user_role table structure
-- ============================================
-- This migration:
-- 1. Removes refresh_token_hash and device_info from sessions
-- 2. Removes roles JSONB column from users
-- 3. Creates roles and user_role tables
-- 4. Migrates existing roles data to user_role table
-- ============================================

-- Step 1: Create roles table
CREATE TABLE IF NOT EXISTS roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE roles IS 'System roles for access control';
COMMENT ON COLUMN roles.name IS 'Role name (admin, staff, user)';

CREATE INDEX IF NOT EXISTS idx_roles_name ON roles(name);

-- Step 2: Create user_role junction table
CREATE TABLE IF NOT EXISTS user_role (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, role_id)
);

COMMENT ON TABLE user_role IS 'User role assignments (many-to-many)';

CREATE INDEX IF NOT EXISTS idx_user_role_user ON user_role(user_id);
CREATE INDEX IF NOT EXISTS idx_user_role_role ON user_role(role_id);

-- Step 3: Seed default roles if they don't exist
INSERT INTO roles (name, description) VALUES
  ('admin', 'Administrator with full access'),
  ('staff', 'Staff member with elevated permissions'),
  ('user', 'Regular user with standard access')
ON CONFLICT (name) DO NOTHING;

-- Step 4: Migrate existing roles from users.roles JSONB to user_role table
-- This handles existing users that have roles stored in the JSONB column
DO $$
DECLARE
  user_record RECORD;
  role_name TEXT;
  role_id_var UUID;
BEGIN
  FOR user_record IN 
    SELECT id, roles FROM users WHERE roles IS NOT NULL AND roles::text != 'null'::text
  LOOP
    -- Extract roles from JSONB array
    FOR role_name IN 
      SELECT jsonb_array_elements_text(user_record.roles::jsonb)
    LOOP
      -- Get or create role
      SELECT id INTO role_id_var FROM roles WHERE name = role_name;
      
      IF role_id_var IS NULL THEN
        -- Create role if it doesn't exist
        INSERT INTO roles (name, description) 
        VALUES (role_name, 'Migrated role: ' || role_name)
        RETURNING id INTO role_id_var;
      END IF;
      
      -- Assign role to user (ignore if already exists)
      INSERT INTO user_role (user_id, role_id)
      VALUES (user_record.id, role_id_var)
      ON CONFLICT (user_id, role_id) DO NOTHING;
    END LOOP;
  END LOOP;
END $$;

-- Step 5: Remove device_info and refresh_token_hash from sessions
ALTER TABLE sessions 
  DROP COLUMN IF EXISTS device_info,
  DROP COLUMN IF EXISTS refresh_token_hash;

-- Step 6: Remove roles column from users
ALTER TABLE users 
  DROP COLUMN IF EXISTS roles;

-- Step 7: Add trigger for roles updated_at
CREATE TRIGGER trigger_roles_updated_at
    BEFORE UPDATE ON roles
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Step 8: Verify migration
DO $$
DECLARE
  role_count INTEGER;
  user_role_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO role_count FROM roles;
  SELECT COUNT(*) INTO user_role_count FROM user_role;
  
  RAISE NOTICE 'Migration complete:';
  RAISE NOTICE '  - Roles created: %', role_count;
  RAISE NOTICE '  - User role assignments: %', user_role_count;
END $$;

