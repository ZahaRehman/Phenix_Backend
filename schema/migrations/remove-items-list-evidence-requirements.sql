-- ============================================
-- MIGRATION: Remove items_list and evidence_requirements from claims table
-- ============================================
-- This migration:
-- 1. Removes items_list column from claims table
-- 2. Removes evidence_requirements column from claims table
-- ============================================
-- Run this in each tenant schema
-- ============================================

-- Step 1: Check if columns exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = current_schema() 
    AND table_name = 'claims'
    AND column_name = 'items_list'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = current_schema() 
    AND table_name = 'claims'
    AND column_name = 'evidence_requirements'
  ) THEN
    RAISE NOTICE 'Columns items_list and evidence_requirements do not exist, skipping migration';
    RETURN;
  END IF;
END $$;

-- Step 2: Remove items_list column
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = current_schema() 
    AND table_name = 'claims'
    AND column_name = 'items_list'
  ) THEN
    ALTER TABLE claims DROP COLUMN items_list;
    RAISE NOTICE 'Dropped items_list column';
  END IF;
END $$;

-- Step 3: Remove evidence_requirements column
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = current_schema() 
    AND table_name = 'claims'
    AND column_name = 'evidence_requirements'
  ) THEN
    ALTER TABLE claims DROP COLUMN evidence_requirements;
    RAISE NOTICE 'Dropped evidence_requirements column';
  END IF;
END $$;

-- Step 4: Update table comment
COMMENT ON TABLE claims IS 'Insurance claims';

-- Step 5: Verify migration
DO $$
DECLARE
  items_list_exists BOOLEAN;
  evidence_requirements_exists BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = current_schema() 
    AND table_name = 'claims'
    AND column_name = 'items_list'
  ) INTO items_list_exists;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = current_schema() 
    AND table_name = 'claims'
    AND column_name = 'evidence_requirements'
  ) INTO evidence_requirements_exists;

  IF NOT items_list_exists AND NOT evidence_requirements_exists THEN
    RAISE NOTICE 'Migration complete: items_list and evidence_requirements columns removed';
  ELSE
    RAISE WARNING 'Migration may have failed. items_list exists: %, evidence_requirements exists: %', items_list_exists, evidence_requirements_exists;
  END IF;
END $$;

