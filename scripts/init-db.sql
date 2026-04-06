-- Enable pgvector extension for vector embeddings
-- Note: Requires pgvector Docker image. Commented out for now.
-- CREATE EXTENSION IF NOT EXISTS vector;

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create initial global schema tables will be created by TypeORM migrations
-- This is just the initialization script for Docker

-- Set timezone
SET timezone = 'UTC';

-- Log initialization
DO $$
BEGIN
  RAISE NOTICE 'Phenix database initialized successfully';
END $$;
