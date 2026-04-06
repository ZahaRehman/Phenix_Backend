-- ============================================
-- PHENIX BACKEND - DEVELOPMENT SEED DATA
-- ============================================
-- This script creates sample data for development
-- WARNING: Only for development environments!
-- Version: 1.0.0
-- Created: 2024-10-30
-- ============================================

\echo '================================================'
\echo 'Loading development seed data...'
\echo '================================================'
\echo ''

-- ============================================
-- GLOBAL DATA - Create Demo Tenants
-- ============================================

\echo 'Creating demo tenants...'

INSERT INTO public.tenants (id, slug, name, config, status) VALUES
  ('550e8400-e29b-41d4-a716-446655440000', 'demo-insurance', 'Demo Insurance Company',
   '{"max_users": 50, "features": ["voice_ai", "admin_guidance"], "branding": {"primary_color": "#0066CC"}}'::jsonb,
   'active'),
  ('660e8400-e29b-41d4-a716-446655440001', 'test-corp', 'Test Corporation',
   '{"max_users": 100, "features": ["voice_ai", "admin_guidance", "analytics"]}'::jsonb,
   'active')
ON CONFLICT (slug) DO NOTHING;

\echo '  ✓ 2 demo tenants created'

-- ============================================
-- CREATE TENANT SCHEMAS
-- ============================================

\echo 'Creating tenant schema: demo-insurance...'

CREATE SCHEMA IF NOT EXISTS tenant_demo_insurance;
SET search_path TO tenant_demo_insurance, public;
\i 02-tenant-schema-template.sql

INSERT INTO public.tenant_schemas (tenant_id, schema_name, migrated_version)
VALUES ('550e8400-e29b-41d4-a716-446655440000', 'tenant_demo_insurance', 1)
ON CONFLICT (schema_name) DO NOTHING;

\echo '  ✓ tenant_demo_insurance created'

-- ============================================
-- SEED DATA FOR tenant_demo_insurance
-- ============================================

SET search_path TO tenant_demo_insurance;

\echo ''
\echo 'Seeding tenant_demo_insurance...'

-- Users & Profiles
\echo '  Creating users...'

INSERT INTO users (id, email, password_hash, metadata) VALUES
  ('770e8400-e29b-41d4-a716-446655440001', 'admin@demo-insurance.com', '$2b$10$rZ7YvZ0vZ9vZ0vZ0vZ0vZOKxXxXxXxXxXxXxXxXxXxXxXxXxXx', '{"role": "admin"}'),
  ('770e8400-e29b-41d4-a716-446655440002', 'user@demo-insurance.com', '$2b$10$rZ7YvZ0vZ9vZ0vZ0vZ0vZOKxXxXxXxXxXxXxXxXxXxXxXxXxXx', '{"role": "user"}');

-- User Profiles (including guest users)
INSERT INTO user_profiles (id, email, phone_number, is_authenticated, profile_data) VALUES
  ('880e8400-e29b-41d4-a716-446655440001', 'john.doe@example.com', '+1-555-0001', true, '{"name": "John Doe", "preferences": {"notifications": true}}'),
  ('880e8400-e29b-41d4-a716-446655440002', 'guest@example.com', '+1-555-0002', false, '{"name": "Guest User"}');

-- User Identities
INSERT INTO user_identities (user_id, identity_type, identity_value, verified) VALUES
  ('880e8400-e29b-41d4-a716-446655440001', 'email', 'john.doe@example.com', true),
  ('880e8400-e29b-41d4-a716-446655440001', 'phone', '+1-555-0001', true),
  ('880e8400-e29b-41d4-a716-446655440002', 'email', 'guest@example.com', false);

\echo '  ✓ Users and profiles created'

-- Agents
\echo '  Creating agents...'

INSERT INTO agents (agent_id, agent_name, agent_type, client_id, client_secret, description, scopes) VALUES
  ('agent_voice_01', 'Sophie Voice Agent', 'voice', 'voice_client_001', 'voice_secret_001', 'Primary voice interaction agent', '["read:claims", "write:conversations", "call:agents"]'::jsonb),
  ('agent_action_01', 'Action Orchestrator', 'action', 'action_client_001', 'action_secret_001', 'Backend action orchestration', '["write:claims", "write:evidence", "call:agents"]'::jsonb),
  ('agent_eval_01', 'Evaluation Agent', 'evaluation', 'eval_client_001', 'eval_secret_001', 'Evidence evaluation and validation', '["read:evidence", "write:evidence", "read:policies"]'::jsonb);

-- Agent Prompts
INSERT INTO agent_prompts (agent_id, prompt_version, system_prompt, first_message, is_active) VALUES
  ('agent_voice_01', 'v1.0.0',
   'You are Sophie, a helpful and empathetic insurance claims assistant. Your role is to guide users through the claims process, collect necessary information, and ensure they feel supported.',
   'Hi! I''m Sophie, your claims assistant. I''m here to help you with your insurance claim. Can you tell me what happened?',
   true);

\echo '  ✓ Agents and prompts created'

-- Claims & Evidence
\echo '  Creating sample claims...'

INSERT INTO claims (claim_id, user_id, claimant_name, claimant_email, insurer_name, policy_number, items_list, status, summary, is_demo) VALUES
  ('PHX-2024-001', '880e8400-e29b-41d4-a716-446655440001', 'John Doe', 'john.doe@example.com', 'Demo Insurance Co', 'POL-12345',
   '[{"id": "item_001", "category": "jewelry", "description": "Diamond ring", "estimatedValue": 5000, "status": "pending"}]'::jsonb,
   'ongoing', 'Lost diamond ring during travel', false),
  ('PHX-2024-002', '880e8400-e29b-41d4-a716-446655440001', 'John Doe', 'john.doe@example.com', 'Demo Insurance Co', 'POL-12345',
   '[{"id": "item_002", "category": "electronics", "description": "Laptop", "estimatedValue": 1200, "status": "approved"}]'::jsonb,
   'approved', 'Laptop damaged in accident', false);

-- Evidence
INSERT INTO evidence (claim_id, evidence_type, file_path, gcs_url, audit_status, audit_result) VALUES
  ('PHX-2024-001', 'photo', '/evidence/PHX-2024-001/photo1.jpg', 'gs://phenix-evidence-dev/PHX-2024-001/photo1.jpg',
   'approved', '{"requirements": [{"type": "photo", "status": "accepted"}]}'::jsonb),
  ('PHX-2024-001', 'receipt', '/evidence/PHX-2024-001/receipt1.pdf', 'gs://phenix-evidence-dev/PHX-2024-001/receipt1.pdf',
   'pending', '{"requirements": [{"type": "receipt", "status": "pending"}]}'::jsonb);

-- Claim Timeline
INSERT INTO claim_timeline (claim_id, event_type, description, actor_id, actor_type, metadata) VALUES
  ('PHX-2024-001', 'claim.created', 'Claim created by user', '880e8400-e29b-41d4-a716-446655440001', 'user', '{}'::jsonb),
  ('PHX-2024-001', 'evidence.uploaded', 'Photo evidence uploaded', '880e8400-e29b-41d4-a716-446655440001', 'user', '{"evidence_type": "photo"}'::jsonb),
  ('PHX-2024-001', 'evidence.approved', 'Evidence approved by system', NULL, 'system', '{"evidence_id": 1, "status": "approved"}'::jsonb),
  ('PHX-2024-002', 'claim.created', 'Claim created by user', '880e8400-e29b-41d4-a716-446655440001', 'user', '{}'::jsonb),
  ('PHX-2024-002', 'status.changed', 'Claim approved', NULL, 'system', '{"old_status": "ongoing", "new_status": "approved"}'::jsonb);

\echo '  ✓ Claims and evidence created'

-- Conversations
\echo '  Creating conversations...'

INSERT INTO conversations (conversation_id, session_id, claim_id, elevenlabs_conversation_id, user_name, agent_id, status) VALUES
  ('conv_001', '880e8400-e29b-41d4-a716-446655440001', 'PHX-2024-001', 'el_conv_001', 'John Doe', 'agent_voice_01', 'completed'),
  ('conv_002', '880e8400-e29b-41d4-a716-446655440001', 'PHX-2024-002', 'el_conv_002', 'John Doe', 'agent_voice_01', 'completed');

-- Conversation Messages
INSERT INTO conversation_messages (conversation_id, message_type, content) VALUES
  (1, 'assistant', 'Hi! I''m Sophie, your claims assistant. How can I help you today?'),
  (1, 'user', 'I lost my diamond ring during travel'),
  (1, 'assistant', 'I''m sorry to hear that. Let me help you file a claim. Can you provide your policy number?'),
  (1, 'user', 'POL-12345'),
  (1, 'assistant', 'Thank you. Can you estimate the value of the ring?'),
  (1, 'user', '$5,000'),
  (1, 'assistant', 'Got it. I''ll need you to upload some evidence. Do you have a photo and receipt?');

\echo '  ✓ Conversations created'

-- Organizations & Policies
\echo '  Creating policies...'

INSERT INTO organizations (org_name, settings) VALUES
  ('Demo Insurance Co', '{"contact": "support@demo-insurance.com", "phone": "1-800-DEMO-INS"}'::jsonb);

INSERT INTO org_policies (org_id, policy_name, policy_content, category, tags, is_active) VALUES
  ((SELECT id FROM organizations WHERE org_name = 'Demo Insurance Co'),
   'Jewelry Coverage Policy',
   'This policy covers loss, theft, or damage to jewelry items valued up to $10,000. Evidence requirements: original receipt, appraisal (for items >$5,000), photos of item.',
   'jewelry',
   '["jewelry", "coverage", "personal-property"]'::jsonb,
   true),
  ((SELECT id FROM organizations WHERE org_name = 'Demo Insurance Co'),
   'Electronics Coverage Policy',
   'This policy covers accidental damage and theft of electronic devices up to $5,000 per item. Evidence requirements: purchase receipt, photos of damage, police report (if theft).',
   'electronics',
   '["electronics", "coverage", "personal-property"]'::jsonb,
   true);

\echo '  ✓ Policies created'

-- Item Categories
\echo '  Creating categories...'

INSERT INTO item_categories (category_name, attributes, evidence_rules, validation_rules) VALUES
  ('jewelry',
   '{"typical_items": ["rings", "necklaces", "bracelets", "watches"], "value_range": [100, 50000]}'::jsonb,
   '{"required": ["receipt", "photo"], "optional": ["appraisal"]}'::jsonb,
   '{"max_age_days": 1825, "photo_quality": "high", "receipt_required_above": 1000}'::jsonb),
  ('electronics',
   '{"typical_items": ["laptops", "phones", "tablets", "cameras"], "value_range": [100, 5000]}'::jsonb,
   '{"required": ["receipt", "photo"], "optional": ["warranty"]}'::jsonb,
   '{"max_age_days": 1095, "photo_quality": "medium", "receipt_required_above": 500}'::jsonb),
  ('furniture',
   '{"typical_items": ["sofa", "table", "chair", "bed"], "value_range": [200, 10000]}'::jsonb,
   '{"required": ["photo"], "optional": ["receipt"]}'::jsonb,
   '{"max_age_days": 3650, "photo_quality": "medium", "receipt_required_above": 2000}'::jsonb);

\echo '  ✓ Categories created'

-- Demo Links
\echo '  Creating demo links...'

INSERT INTO demo_links (token, claim_id, email, expires_at, notes) VALUES
  ('demo_token_001', 'PHX-2024-001', 'demo@example.com', NOW() + INTERVAL '30 days', 'Demo link for testing'),
  ('demo_token_002', 'PHX-2024-002', 'demo@example.com', NOW() + INTERVAL '30 days', 'Demo link for testing');

\echo '  ✓ Demo links created'

-- User Claim History
INSERT INTO user_claim_history (user_id, claim_id, interaction_summary) VALUES
  ('880e8400-e29b-41d4-a716-446655440001', 'PHX-2024-001', '{"interactions": 7, "duration_minutes": 15, "outcome": "ongoing"}'::jsonb),
  ('880e8400-e29b-41d4-a716-446655440001', 'PHX-2024-002', '{"interactions": 5, "duration_minutes": 10, "outcome": "approved"}'::jsonb);

\echo '  ✓ User claim history created'

-- ============================================
-- GLOBAL AUDIT LOGS
-- ============================================

SET search_path TO public;

\echo ''
\echo 'Creating audit logs...'

INSERT INTO audit_logs (tenant_id, user_id, action, resource_type, resource_id, changes) VALUES
  ('550e8400-e29b-41d4-a716-446655440000', '880e8400-e29b-41d4-a716-446655440001', 'claim.created', 'claim', 'PHX-2024-001', '{"status": "ongoing"}'::jsonb),
  ('550e8400-e29b-41d4-a716-446655440000', '880e8400-e29b-41d4-a716-446655440001', 'evidence.uploaded', 'evidence', '1', '{"type": "photo"}'::jsonb),
  ('550e8400-e29b-41d4-a716-446655440000', NULL, 'evidence.approved', 'evidence', '1', '{"old_status": "pending", "new_status": "approved"}'::jsonb);

\echo '  ✓ Audit logs created'

-- ============================================
-- SEED DATA COMPLETE
-- ============================================

\echo ''
\echo '================================================'
\echo 'Seed data loaded successfully!'
\echo ''
\echo 'Summary:'
\echo '  - 2 tenants created'
\echo '  - 1 tenant schema populated (tenant_demo_insurance)'
\echo '  - 2 users, 2 user profiles'
\echo '  - 3 agents with prompts'
\echo '  - 2 sample claims with evidence'
\echo '  - 2 conversations with messages'
\echo '  - 2 policies, 3 categories'
\echo '  - 2 demo links'
\echo ''
\echo 'Test credentials:'
\echo '  Admin: admin@demo-insurance.com / password123'
\echo '  User: user@demo-insurance.com / password123'
\echo ''
\echo 'Demo links:'
\echo '  http://localhost:3000/demo/demo_token_001'
\echo '  http://localhost:3000/demo/demo_token_002'
\echo '================================================'
\echo ''
