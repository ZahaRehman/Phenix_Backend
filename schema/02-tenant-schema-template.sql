-- ============================================
-- PHENIX BACKEND - PER-TENANT SCHEMA TEMPLATE
-- ============================================
-- This schema is created for each tenant
-- Replace {schema_name} with actual tenant schema
-- Example: tenant_abc_insurance
-- Version: 1.0.0
-- Created: 2024-10-30
-- Total Tables: 28
-- ============================================

-- Note: This file should be executed with search_path set to the tenant schema
-- Example: SET search_path TO tenant_abc_insurance;

-- ============================================
-- AUTHENTICATION & USERS (3 tables)
-- ============================================

-- TABLE: users
-- Purpose: Authenticated user accounts
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  keycloak_id TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

COMMENT ON TABLE users IS 'Authenticated user accounts';
COMMENT ON COLUMN users.password_hash IS 'bcrypt hashed password (10 rounds)';
COMMENT ON COLUMN users.keycloak_id IS 'Keycloak user ID (sub claim) - links local user to Keycloak user';
COMMENT ON COLUMN users.deleted_at IS 'Soft delete timestamp';

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_keycloak_id ON users(keycloak_id) WHERE keycloak_id IS NOT NULL;
CREATE INDEX idx_users_deleted_at ON users(deleted_at) WHERE deleted_at IS NOT NULL;

-- TABLE: sessions
-- Purpose: Session audit trail and integration (Keycloak handles authentication)
CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  keycloak_session_id TEXT, -- Keycloak session ID (sid claim from token)
  keycloak_refresh_token_hash TEXT, -- SHA-256 hash of Keycloak refresh token
  expires_at TIMESTAMPTZ NOT NULL, -- When Keycloak refresh token expires
  ip_address INET,
  user_agent TEXT,
  is_active BOOLEAN DEFAULT TRUE, -- Can be revoked locally
  last_activity TIMESTAMPTZ DEFAULT NOW(), -- Last token refresh or activity
  created_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE sessions IS 'Session audit trail - Keycloak handles authentication, we track for audit/analytics/security';
COMMENT ON COLUMN sessions.keycloak_session_id IS 'Keycloak session ID (sid claim from token) - links to Keycloak session';
COMMENT ON COLUMN sessions.keycloak_refresh_token_hash IS 'SHA-256 hash of Keycloak refresh token for tracking and lookup';
COMMENT ON COLUMN sessions.is_active IS 'Can be revoked locally (Keycloak token may still be valid)';
COMMENT ON COLUMN sessions.last_activity IS 'Last token refresh or activity timestamp';

CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_sessions_expires_at ON sessions(expires_at);
CREATE INDEX idx_sessions_keycloak_session ON sessions(keycloak_session_id) WHERE keycloak_session_id IS NOT NULL;
CREATE INDEX idx_sessions_keycloak_refresh_token ON sessions(keycloak_refresh_token_hash) WHERE keycloak_refresh_token_hash IS NOT NULL;
CREATE INDEX idx_sessions_is_active ON sessions(is_active) WHERE is_active = TRUE;
CREATE INDEX idx_sessions_last_activity ON sessions(last_activity DESC);

-- TABLE: roles
-- Purpose: System roles (admin, staff, user)
CREATE TABLE roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE roles IS 'System roles for access control';
COMMENT ON COLUMN roles.name IS 'Role name (admin, staff, user)';

CREATE INDEX idx_roles_name ON roles(name);

-- TABLE: user_role
-- Purpose: Many-to-many relationship between users and roles
CREATE TABLE user_role (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, role_id)
);

COMMENT ON TABLE user_role IS 'User role assignments (many-to-many)';

CREATE INDEX idx_user_role_user ON user_role(user_id);
CREATE INDEX idx_user_role_role ON user_role(role_id);

-- ============================================
-- CLAIMS DOMAIN (7 tables)
-- ============================================

-- TABLE: claims
-- Purpose: Insurance claims
CREATE TABLE claims (
  id BIGSERIAL PRIMARY KEY,
  claim_id TEXT NOT NULL UNIQUE,
  user_id UUID,
  claimant_name TEXT,
  claimant_email TEXT,
  insurer_name TEXT,
  policy_number TEXT,
  status TEXT DEFAULT 'ongoing' CHECK (status IN ('ongoing', 'approved', 'rejected', 'pending', 'closed')),
  summary TEXT,
  
  
  claim_description TEXT,
  number_of_claim_items INTEGER,
  excess NUMERIC(12, 2),
  per_item_limit NUMERIC(12, 2),
  policy_limit NUMERIC(12, 2),
  delegated_authority BOOLEAN DEFAULT FALSE,
  
  -- Insured Person
  insured_first_name TEXT,
  insured_last_name TEXT,
  
  -- Contact Person
  contact_first_name TEXT,
  contact_last_name TEXT,
  relationship_to_insured TEXT,
  contact_email TEXT,
  contact_mobile TEXT,
  contact_home_phone TEXT,
  preferred_contact TEXT,
  brokerage TEXT,
  
  is_demo BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE claims IS 'Insurance claims';
COMMENT ON COLUMN claims.claim_id IS 'Business identifier (e.g., PHX-2024-001)';
COMMENT ON COLUMN claims.user_id IS 'Links to users table (UUID reference)';
COMMENT ON COLUMN claims.claim_description IS 'Detailed description of the claim';
COMMENT ON COLUMN claims.number_of_claim_items IS 'Number of items in this claim (may differ from actual claim_items count)';
COMMENT ON COLUMN claims.excess IS 'Excess amount for the claim';
COMMENT ON COLUMN claims.per_item_limit IS 'Maximum claim amount per item';
COMMENT ON COLUMN claims.policy_limit IS 'Overall policy limit';
COMMENT ON COLUMN claims.delegated_authority IS 'Whether claim has delegated authority';
COMMENT ON COLUMN claims.insured_first_name IS 'First name of insured person';
COMMENT ON COLUMN claims.insured_last_name IS 'Last name of insured person';
COMMENT ON COLUMN claims.contact_first_name IS 'First name of contact person';
COMMENT ON COLUMN claims.contact_last_name IS 'Last name of contact person';
COMMENT ON COLUMN claims.relationship_to_insured IS 'Relationship of contact to insured (e.g., spouse, self)';
COMMENT ON COLUMN claims.contact_email IS 'Email address of contact person';
COMMENT ON COLUMN claims.contact_mobile IS 'Mobile phone of contact person';
COMMENT ON COLUMN claims.contact_home_phone IS 'Home phone of contact person';
COMMENT ON COLUMN claims.preferred_contact IS 'Preferred contact method (e.g., email, mobile, home_phone)';
COMMENT ON COLUMN claims.brokerage IS 'Insurance brokerage name';

CREATE INDEX idx_claims_claim_id ON claims(claim_id);
CREATE INDEX idx_claims_user_id ON claims(user_id);
CREATE INDEX idx_claims_status ON claims(status);
CREATE INDEX idx_claims_created_at ON claims(created_at DESC);
CREATE INDEX idx_claims_contact_email ON claims(contact_email);
CREATE INDEX idx_claims_insured_name ON claims(insured_first_name, insured_last_name);

-- TABLE: claim_items
-- Purpose: Individual items within a claim
CREATE TABLE claim_items (
  id BIGSERIAL PRIMARY KEY,
  claim_id TEXT NOT NULL REFERENCES claims(claim_id) ON DELETE CASCADE,
  item_number INTEGER NOT NULL,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  estimated_value NUMERIC(12, 2),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'under_review')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(claim_id, item_number)
);

COMMENT ON TABLE claim_items IS 'Individual items within a claim';
COMMENT ON COLUMN claim_items.item_number IS 'Sequential number within claim (1, 2, 3...)';
COMMENT ON COLUMN claim_items.category IS 'Item category (e.g., electronics, jewelry, furniture)';
COMMENT ON COLUMN claim_items.estimated_value IS 'User-provided estimated value';
COMMENT ON COLUMN claim_items.status IS 'Individual item status (pending, approved, rejected, under_review)';

CREATE INDEX idx_claim_items_claim ON claim_items(claim_id);
CREATE INDEX idx_claim_items_status ON claim_items(status);
CREATE INDEX idx_claim_items_category ON claim_items(category);
CREATE INDEX idx_claim_items_created_at ON claim_items(created_at DESC);

-- TABLE: evidence
-- Purpose: Uploaded evidence files
CREATE TABLE evidence (
  id BIGSERIAL PRIMARY KEY,
  claim_item_id BIGINT NOT NULL REFERENCES claim_items(id) ON DELETE CASCADE,
  evidence_type TEXT CHECK (evidence_type IN ('photo', 'document', 'video', 'receipt', 'appraisal')),
  file_path TEXT,
  gcs_url TEXT,
  vertex_ai_doc_id UUID,
  audit_status TEXT DEFAULT 'pending' CHECK (audit_status IN ('pending', 'approved', 'rejected', 'manual_review', 'error')),
  audit_result JSONB,
  metadata JSONB DEFAULT '{}',
  audit_timestamp TIMESTAMPTZ,
  signed_url TEXT,
  signed_url_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE evidence IS 'Uploaded evidence files stored in GCS, linked to specific claim items';
COMMENT ON COLUMN evidence.claim_item_id IS 'Links to claim_items table (evidence is always item-specific)';
COMMENT ON COLUMN evidence.gcs_url IS 'Permanent GCS URL';
COMMENT ON COLUMN evidence.vertex_ai_doc_id IS 'Links to Vertex AI Search document';
COMMENT ON COLUMN evidence.audit_result IS 'Detailed audit results with requirements and status';
COMMENT ON COLUMN evidence.signed_url IS 'Temporary access URL (1 hour expiry)';

CREATE INDEX idx_evidence_claim_item ON evidence(claim_item_id);
CREATE INDEX idx_evidence_audit_status ON evidence(audit_status);
CREATE INDEX idx_evidence_vertex_ai ON evidence(vertex_ai_doc_id);
CREATE INDEX idx_evidence_created_at ON evidence(created_at DESC);

-- TABLE: claim_timeline
-- Purpose: Audit trail of claim lifecycle events
CREATE TABLE claim_timeline (
  id BIGSERIAL PRIMARY KEY,
  claim_id TEXT NOT NULL REFERENCES claims(claim_id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  description TEXT,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  actor_id UUID,
  actor_type TEXT CHECK (actor_type IN ('user', 'agent', 'system')),
  metadata JSONB DEFAULT '{}'
);

COMMENT ON TABLE claim_timeline IS 'Immutable audit trail of all claim lifecycle events';
COMMENT ON COLUMN claim_timeline.event_type IS 'Event type using dot notation (e.g., claim.created, evidence.uploaded, status.changed)';
COMMENT ON COLUMN claim_timeline.actor_id IS 'User ID or agent ID who triggered the event';
COMMENT ON COLUMN claim_timeline.actor_type IS 'user | agent | system';
COMMENT ON COLUMN claim_timeline.metadata IS 'Event-specific details (old_status, new_status, reason)';

CREATE INDEX idx_claim_timeline_claim ON claim_timeline(claim_id);
CREATE INDEX idx_claim_timeline_timestamp ON claim_timeline(timestamp DESC);
CREATE INDEX idx_claim_timeline_actor ON claim_timeline(actor_id);
CREATE INDEX idx_claim_timeline_event_type ON claim_timeline(event_type);

-- TABLE: valuations
-- Purpose: Item valuations
CREATE TABLE valuations (
  id BIGSERIAL PRIMARY KEY,
  claim_item_id BIGINT NOT NULL REFERENCES claim_items(id) ON DELETE CASCADE,
  amount NUMERIC(12, 2),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE valuations IS 'Item valuation estimates (per-item valuations)';
COMMENT ON COLUMN valuations.claim_item_id IS 'Links to claim_items table (valuations are always per-item)';

CREATE INDEX idx_valuations_claim_item ON valuations(claim_item_id);
CREATE INDEX idx_valuations_status ON valuations(status);

-- TABLE: item_evaluations
-- Purpose: Evaluation results for claim items
CREATE TABLE item_evaluations (
  id BIGSERIAL PRIMARY KEY,
  claim_item_id BIGINT NOT NULL REFERENCES claim_items(id) ON DELETE CASCADE,
  evaluation_status TEXT DEFAULT 'pending' CHECK (evaluation_status IN ('pending', 'in_progress', 'approved', 'rejected', 'needs_review', 'escalated')),
  evaluation_result TEXT,
  evaluation_criteria JSONB DEFAULT '{}',
  evaluator_id TEXT,
  evaluator_type TEXT CHECK (evaluator_type IN ('agent', 'user', 'system')),
  confidence_score NUMERIC(3, 2),
  reasoning TEXT,
  notes TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  evaluated_at TIMESTAMPTZ
);

COMMENT ON TABLE item_evaluations IS 'Evaluation results for individual claim items';
COMMENT ON COLUMN item_evaluations.claim_item_id IS 'Links to claim_items table';
COMMENT ON COLUMN item_evaluations.evaluation_status IS 'Current evaluation status (pending, in_progress, approved, rejected, needs_review, escalated)';
COMMENT ON COLUMN item_evaluations.evaluation_result IS 'Final evaluation result summary';
COMMENT ON COLUMN item_evaluations.evaluation_criteria IS 'JSONB criteria used for evaluation (category rules, evidence requirements, etc.)';
COMMENT ON COLUMN item_evaluations.evaluator_id IS 'ID of evaluator (agent_id or user_id)';
COMMENT ON COLUMN item_evaluations.evaluator_type IS 'Type of evaluator (agent, user, system)';
COMMENT ON COLUMN item_evaluations.confidence_score IS 'Confidence score 0.00-1.00 for automated evaluations';
COMMENT ON COLUMN item_evaluations.reasoning IS 'Detailed reasoning for the evaluation decision';
COMMENT ON COLUMN item_evaluations.evaluated_at IS 'Timestamp when evaluation was completed';

CREATE INDEX idx_item_evaluations_claim_item ON item_evaluations(claim_item_id);
CREATE INDEX idx_item_evaluations_status ON item_evaluations(evaluation_status);
CREATE INDEX idx_item_evaluations_evaluator ON item_evaluations(evaluator_type, evaluator_id);
CREATE INDEX idx_item_evaluations_evaluated_at ON item_evaluations(evaluated_at DESC);

-- TABLE: user_claim_history
-- Purpose: Track all claims per user for cross-case analysis
CREATE TABLE user_claim_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  claim_id TEXT NOT NULL REFERENCES claims(claim_id) ON DELETE CASCADE,
  interaction_summary JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE user_claim_history IS 'Track all claims per user for cross-case analysis (not fraud detection)';

CREATE INDEX idx_user_claim_history_user ON user_claim_history(user_id);
CREATE INDEX idx_user_claim_history_claim ON user_claim_history(claim_id);

-- ============================================
-- CONVERSATIONS (2 tables)
-- ============================================

-- TABLE: conversations
-- Purpose: Voice/chat conversation sessions
CREATE TABLE conversations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  claim_id TEXT REFERENCES claims(claim_id) ON DELETE SET NULL,
  elevenlabs_conversation_id TEXT,
  user_name TEXT,
  agent_id TEXT,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'abandoned')),
  started_at TIMESTAMPTZ DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  device_id TEXT,
  summary TEXT
);

COMMENT ON TABLE conversations IS 'Voice/chat conversation sessions with agents';
COMMENT ON COLUMN conversations.elevenlabs_conversation_id IS 'ElevenLabs session ID';
COMMENT ON COLUMN conversations.summary IS 'Summary of the conversation';

CREATE INDEX idx_conversations_claim ON conversations(claim_id);
CREATE INDEX idx_conversations_agent ON conversations(agent_id);
CREATE INDEX idx_conversations_status ON conversations(status);
CREATE INDEX idx_conversations_started_at ON conversations(started_at DESC);

-- TABLE: conversation_messages
-- Purpose: Individual conversation messages
CREATE TABLE conversation_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  message_type TEXT NOT NULL CHECK (message_type IN ('user', 'assistant', 'admin_guidance', 'system')),
  content TEXT NOT NULL,
  timestamp_ms BIGINT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE conversation_messages IS 'Individual messages in conversations';
COMMENT ON COLUMN conversation_messages.message_type IS 'user | assistant | admin_guidance | system';

CREATE INDEX idx_conversation_messages_conversation ON conversation_messages(conversation_id);
CREATE INDEX idx_conversation_messages_created_at ON conversation_messages(created_at DESC);

-- ============================================
-- AGENTS (3 tables)
-- ============================================

-- TABLE: agents
-- Purpose: Agent registry with OAuth2-style credentials
CREATE TABLE agents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agent_id TEXT NOT NULL UNIQUE,
  agent_name TEXT NOT NULL,
  agent_type TEXT NOT NULL CHECK (agent_type IN ('voice', 'action', 'evaluation', 'policy', 'admin')),
  client_id TEXT NOT NULL,
  client_secret TEXT NOT NULL,
  description TEXT,
  scopes JSONB DEFAULT '[]',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE agents IS 'Agent registry with OAuth2-style authentication';
COMMENT ON COLUMN agents.agent_id IS 'Unique agent identifier (e.g., agent_voice_01)';
COMMENT ON COLUMN agents.client_id IS 'OAuth2 client ID';
COMMENT ON COLUMN agents.client_secret IS 'OAuth2 client secret (safe to store)';
COMMENT ON COLUMN agents.scopes IS 'Agent permissions array';

CREATE INDEX idx_agents_agent_id ON agents(agent_id);
CREATE INDEX idx_agents_type ON agents(agent_type);
CREATE INDEX idx_agents_is_active ON agents(is_active);

-- TABLE: agent_prompts
-- Purpose: Versioned system prompts for agents
CREATE TABLE agent_prompts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agent_id TEXT NOT NULL,
  prompt_version TEXT DEFAULT 'v1.0.0',
  system_prompt TEXT NOT NULL,
  first_message TEXT,
  variables JSONB,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE agent_prompts IS 'Versioned system prompts for agents';
COMMENT ON COLUMN agent_prompts.prompt_version IS 'Semantic version (e.g., v1.0.0)';

CREATE INDEX idx_agent_prompts_agent ON agent_prompts(agent_id);
CREATE INDEX idx_agent_prompts_is_active ON agent_prompts(is_active);

-- TABLE: agent_decisions
-- Purpose: Decision index (full content in GCS)
CREATE TABLE agent_decisions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  decision_id TEXT NOT NULL UNIQUE,
  session_id UUID,
  agent_id TEXT,
  gcs_path TEXT NOT NULL,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  status TEXT DEFAULT 'success' CHECK (status IN ('success', 'failed', 'pending'))
);

COMMENT ON TABLE agent_decisions IS 'Agent decision index (full payload stored in GCS)';
COMMENT ON COLUMN agent_decisions.gcs_path IS 'GCS path: gs://bucket/decisions/{session_id}/{decision_id}.json';
COMMENT ON COLUMN agent_decisions.status IS 'success | failed | pending';

CREATE INDEX idx_agent_decisions_session ON agent_decisions(session_id);
CREATE INDEX idx_agent_decisions_agent ON agent_decisions(agent_id);
CREATE INDEX idx_agent_decisions_timestamp ON agent_decisions(timestamp DESC);



-- TABLE: organizations
-- Purpose: Insurance organizations
CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_name TEXT NOT NULL,
  settings JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE organizations IS 'Insurance organizations';

CREATE INDEX idx_organizations_org_name ON organizations(org_name);

-- TABLE: org_policies
-- Purpose: Policy documents with Vertex AI linking
CREATE TABLE org_policies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  policy_name TEXT NOT NULL,
  policy_content TEXT NOT NULL,
  vertex_ai_doc_id UUID UNIQUE,
  category TEXT,
  tags JSONB DEFAULT '[]',
  version INTEGER DEFAULT 1,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE org_policies IS 'Policy documents with full text and Vertex AI Search linking';
COMMENT ON COLUMN org_policies.policy_content IS 'Full policy text stored in PostgreSQL';
COMMENT ON COLUMN org_policies.vertex_ai_doc_id IS 'Links to Vertex AI Search document';

CREATE INDEX idx_org_policies_org ON org_policies(org_id);
CREATE INDEX idx_org_policies_vertex ON org_policies(vertex_ai_doc_id);
CREATE INDEX idx_org_policies_category ON org_policies(category);
CREATE INDEX idx_org_policies_is_active ON org_policies(is_active);

-- TABLE: item_categories
-- Purpose: Expandable category taxonomy for home contents
CREATE TABLE item_categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  category_name TEXT NOT NULL,
  parent_category_id UUID REFERENCES item_categories(id) ON DELETE SET NULL,
  subcategories JSONB,
  attributes JSONB,
  evidence_rules JSONB,
  validation_rules JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE item_categories IS 'Expandable category taxonomy (jewelry, electronics, furniture, etc.)';
COMMENT ON COLUMN item_categories.parent_category_id IS 'Self-referencing for hierarchy';
COMMENT ON COLUMN item_categories.attributes IS 'Dynamic attributes per category';
COMMENT ON COLUMN item_categories.evidence_rules IS 'Required evidence types';
COMMENT ON COLUMN item_categories.validation_rules IS 'Quality checks';

CREATE INDEX idx_item_categories_name ON item_categories(category_name);
CREATE INDEX idx_item_categories_parent ON item_categories(parent_category_id);

-- ============================================
-- CLAIM LINKS & ANALYTICS (2 tables)
-- ============================================

-- TABLE: claim_links
-- Purpose: Shareable claim access links
CREATE TABLE claim_links (
  id BIGSERIAL PRIMARY KEY,
  claim_id TEXT NOT NULL REFERENCES claims(claim_id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

COMMENT ON TABLE claim_links IS 'Claim access links with expiration (uses claim_id for lookup)';

CREATE INDEX idx_claim_links_claim ON claim_links(claim_id);
CREATE INDEX idx_claim_links_expires_at ON claim_links(expires_at);

-- TABLE: demo_access_logs
-- Purpose: Track demo link access and conversion
CREATE TABLE demo_access_logs (
  id BIGSERIAL PRIMARY KEY,
  token TEXT,
  accessed_at TIMESTAMPTZ DEFAULT NOW(),
  ip_address INET,
  user_agent TEXT,
  user_id UUID,
  signed_in BOOLEAN DEFAULT FALSE
);

COMMENT ON TABLE demo_access_logs IS 'Track claim link clicks and conversion to authenticated users';
COMMENT ON COLUMN demo_access_logs.token IS 'Stores claim_id for tracking (legacy field name)';
COMMENT ON COLUMN demo_access_logs.user_id IS 'Populated if user signs in after clicking claim link';
COMMENT ON COLUMN demo_access_logs.signed_in IS 'Track claim-link-to-auth conversion';

CREATE INDEX idx_demo_access_logs_token ON demo_access_logs(token);
CREATE INDEX idx_demo_access_logs_user ON demo_access_logs(user_id);
CREATE INDEX idx_demo_access_logs_accessed_at ON demo_access_logs(accessed_at DESC);

-- ============================================
-- TRIGGERS
-- ============================================

-- Auto-update updated_at for tables
CREATE TRIGGER trigger_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_claims_updated_at
    BEFORE UPDATE ON claims
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_claim_items_updated_at
    BEFORE UPDATE ON claim_items
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_item_evaluations_updated_at
    BEFORE UPDATE ON item_evaluations
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_valuations_updated_at
    BEFORE UPDATE ON valuations
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_agents_updated_at
    BEFORE UPDATE ON agents
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_organizations_updated_at
    BEFORE UPDATE ON organizations
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_org_policies_updated_at
    BEFORE UPDATE ON org_policies
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_item_categories_updated_at
    BEFORE UPDATE ON item_categories
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER trigger_roles_updated_at
    BEFORE UPDATE ON roles
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- Per-Tenant Schema Complete (28 tables)
-- ============================================
