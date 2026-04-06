-- ============================================
-- MIGRATION: Update conversations table
-- ============================================
-- This migration:
-- 1. Removes conversation_id and session_id columns from conversations
-- 2. Adds summary TEXT column to conversations
-- ============================================
-- Run this in each tenant schema
-- ============================================

-- Step 1: Drop index on session_id (since we're removing the column)
DROP INDEX IF EXISTS idx_conversations_session;

-- Step 2: Remove conversation_id and session_id columns
ALTER TABLE conversations 
  DROP COLUMN IF EXISTS conversation_id,
  DROP COLUMN IF EXISTS session_id;

-- Step 3: Add summary column
ALTER TABLE conversations 
  ADD COLUMN IF NOT EXISTS summary TEXT;

-- Step 4: Add comment for summary column
COMMENT ON COLUMN conversations.summary IS 'Summary of the conversation';

-- Step 5: Verify migration
DO $$
DECLARE
  column_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO column_count 
  FROM information_schema.columns 
  WHERE table_schema = current_schema()
    AND table_name = 'conversations'
    AND column_name = 'summary';
  
  IF column_count = 0 THEN
    RAISE EXCEPTION 'Migration failed: summary column not found';
  END IF;
  
  RAISE NOTICE 'Migration complete:';
  RAISE NOTICE '  - Removed conversation_id column';
  RAISE NOTICE '  - Removed session_id column';
  RAISE NOTICE '  - Added summary column';
END $$;

