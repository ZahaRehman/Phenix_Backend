-- ============================================
-- MIGRATION: Convert conversations to UUID
-- ============================================
-- This migration:
-- 1. Converts conversations.id from BIGSERIAL to UUID
-- 2. Converts conversation_messages.id from BIGSERIAL to UUID
-- 3. Converts conversation_messages.conversation_id from BIGINT to UUID
-- ============================================
-- Run this in each tenant schema
-- ============================================

-- Step 1: Check if already migrated (id is already UUID)
DO $$
DECLARE
  conv_id_type TEXT;
  msg_id_type TEXT;
BEGIN
  SELECT data_type INTO conv_id_type
  FROM information_schema.columns
  WHERE table_schema = current_schema()
    AND table_name = 'conversations'
    AND column_name = 'id';

  SELECT data_type INTO msg_id_type
  FROM information_schema.columns
  WHERE table_schema = current_schema()
    AND table_name = 'conversation_messages'
    AND column_name = 'id';

  IF conv_id_type = 'uuid' AND msg_id_type = 'uuid' THEN
    RAISE NOTICE 'Tables already using UUID, skipping migration';
    RETURN;
  END IF;
END $$;

-- Step 2: Drop foreign key constraint on conversation_messages
ALTER TABLE conversation_messages 
  DROP CONSTRAINT IF EXISTS conversation_messages_conversation_id_fkey;

-- Step 3: Add new UUID columns
ALTER TABLE conversations 
  ADD COLUMN IF NOT EXISTS id_new UUID DEFAULT uuid_generate_v4();

ALTER TABLE conversation_messages 
  ADD COLUMN IF NOT EXISTS id_new UUID DEFAULT uuid_generate_v4(),
  ADD COLUMN IF NOT EXISTS conversation_id_new UUID;

-- Step 4: Migrate existing data (if any)
DO $$
DECLARE
  conv_record RECORD;
  new_conv_id UUID;
BEGIN
  FOR conv_record IN 
    SELECT id FROM conversations 
    WHERE id_new IS NULL 
      AND id IS NOT NULL
  LOOP
    new_conv_id := uuid_generate_v4();
    UPDATE conversations SET id_new = new_conv_id WHERE id = conv_record.id;
    UPDATE conversation_messages 
    SET conversation_id_new = new_conv_id 
    WHERE conversation_id = conv_record.id;
  END LOOP;
END $$;

-- Step 5: Update conversation_messages with new conversation_id
UPDATE conversation_messages cm
SET conversation_id_new = c.id_new
FROM conversations c
WHERE cm.conversation_id::text = c.id::text
  AND cm.conversation_id_new IS NULL
  AND c.id_new IS NOT NULL;

-- Step 6: Generate UUIDs for messages that don't have them
UPDATE conversation_messages
SET id_new = uuid_generate_v4()
WHERE id_new IS NULL;

-- Step 7: Drop old primary keys and constraints
ALTER TABLE conversation_messages DROP CONSTRAINT IF EXISTS conversation_messages_pkey;
ALTER TABLE conversations DROP CONSTRAINT IF EXISTS conversations_pkey;

-- Step 8: Drop old columns
ALTER TABLE conversation_messages 
  DROP COLUMN IF EXISTS id,
  DROP COLUMN IF EXISTS conversation_id;

ALTER TABLE conversations 
  DROP COLUMN IF EXISTS id;

-- Step 9: Rename new columns to original names
ALTER TABLE conversations 
  RENAME COLUMN id_new TO id;

ALTER TABLE conversation_messages 
  RENAME COLUMN id_new TO id;

ALTER TABLE conversation_messages 
  RENAME COLUMN conversation_id_new TO conversation_id;

-- Step 10: Set NOT NULL constraints
ALTER TABLE conversations 
  ALTER COLUMN id SET NOT NULL,
  ALTER COLUMN id SET DEFAULT uuid_generate_v4();

ALTER TABLE conversation_messages 
  ALTER COLUMN id SET NOT NULL,
  ALTER COLUMN id SET DEFAULT uuid_generate_v4(),
  ALTER COLUMN conversation_id SET NOT NULL;

-- Step 11: Add primary keys
ALTER TABLE conversations 
  ADD PRIMARY KEY (id);

ALTER TABLE conversation_messages 
  ADD PRIMARY KEY (id);

-- Step 12: Recreate foreign key constraint
ALTER TABLE conversation_messages 
  ADD CONSTRAINT conversation_messages_conversation_id_fkey 
  FOREIGN KEY (conversation_id) 
  REFERENCES conversations(id) 
  ON DELETE CASCADE;

-- Step 13: Recreate indexes
CREATE INDEX IF NOT EXISTS idx_conversation_messages_conversation ON conversation_messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_conversation_messages_created_at ON conversation_messages(created_at DESC);

-- Step 14: Verify migration
DO $$
DECLARE
  conv_count INTEGER;
  msg_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO conv_count FROM conversations;
  SELECT COUNT(*) INTO msg_count FROM conversation_messages;
  
  RAISE NOTICE 'Migration complete:';
  RAISE NOTICE '  - Conversations: % (now using UUID)', conv_count;
  RAISE NOTICE '  - Messages: % (now using UUID)', msg_count;
END $$;
