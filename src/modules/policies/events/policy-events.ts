import { EventEnvelope } from '@shared/interfaces/event-envelope.interface';

/**
 * Policies Module Event Schemas
 *
 * Defines all event types and payloads for the policies module.
 * Critical for tracking policy changes that affect agent behavior.
 */

// ============================================================================
// Policy Lifecycle Events
// ============================================================================

export interface PolicyCreatedPayload {
  policyId: string;
  orgId: string;
  policyTitle: string;
  category?: string;
  version: number;
  createdBy?: string;
}

export type PolicyCreatedEvent = EventEnvelope<PolicyCreatedPayload>;

export interface PolicyUpdatedPayload {
  policyId: string;
  orgId: string;
  updatedFields: string[];
  previousVersion?: number;
  newVersion?: number;
  updatedBy?: string;
}

export type PolicyUpdatedEvent = EventEnvelope<PolicyUpdatedPayload>;

export interface PolicyDeletedPayload {
  policyId: string;
  orgId: string;
  deletedBy: string;
  deletionReason?: string;
}

export type PolicyDeletedEvent = EventEnvelope<PolicyDeletedPayload>;

export interface PolicyActivatedPayload {
  policyId: string;
  orgId: string;
  activatedBy?: string;
}

export type PolicyActivatedEvent = EventEnvelope<PolicyActivatedPayload>;

export interface PolicyDeactivatedPayload {
  policyId: string;
  orgId: string;
  deactivatedBy?: string;
  reason?: string;
}

export type PolicyDeactivatedEvent = EventEnvelope<PolicyDeactivatedPayload>;

// ============================================================================
// Policy Version Events
// ============================================================================

export interface PolicyVersionCreatedPayload {
  policyId: string;
  orgId: string;
  version: number;
  previousVersion?: number;
  createdBy?: string;
}

export type PolicyVersionCreatedEvent = EventEnvelope<PolicyVersionCreatedPayload>;

// ============================================================================
// Policy Embedding Events
// ============================================================================

export interface PolicyEmbeddingCreatedPayload {
  policyId: string;
  orgId: string;
  embeddingId: string;
  embeddingVersion?: number;
  dimension?: number;
  model?: string;
}

export type PolicyEmbeddingCreatedEvent = EventEnvelope<PolicyEmbeddingCreatedPayload>;

export interface PolicyEmbeddingUpdatedPayload {
  policyId: string;
  orgId: string;
  embeddingId: string;
  previousVersion?: number;
  newVersion?: number;
}

export type PolicyEmbeddingUpdatedEvent = EventEnvelope<PolicyEmbeddingUpdatedPayload>;

export interface PolicyEmbeddingRegeneratedPayload {
  policyId: string;
  orgId: string;
  embeddingId: string;
  reason?: string;
  regeneratedBy?: string;
}

export type PolicyEmbeddingRegeneratedEvent = EventEnvelope<PolicyEmbeddingRegeneratedPayload>;

// ============================================================================
// Policy Retrieval Events
// ============================================================================

export interface PolicyRetrievedPayload {
  policyId: string;
  orgId: string;
  retrievalMethod: 'rag' | 'direct' | 'vector_search' | 'keyword';
  retrievedBy?: string;
  context?: string;
  relevanceScore?: number;
  claimId?: string;
  sessionId?: string;
}

export type PolicyRetrievedEvent = EventEnvelope<PolicyRetrievedPayload>;

export interface PolicySearchPerformedPayload {
  orgId: string;
  query: string;
  searchType: 'semantic' | 'keyword' | 'hybrid';
  resultsCount: number;
  maxResults?: number;
  searchTime?: number;
  claimId?: string;
}

export type PolicySearchPerformedEvent = EventEnvelope<PolicySearchPerformedPayload>;

// ============================================================================
// Policy Usage Events
// ============================================================================

export interface PolicyUsedByAgentPayload {
  policyId: string;
  orgId: string;
  agentId: string;
  agentType: string;
  usageContext?: string;
  claimId?: string;
  sessionId?: string;
}

export type PolicyUsedByAgentEvent = EventEnvelope<PolicyUsedByAgentPayload>;

// ============================================================================
// Event Type Constants
// ============================================================================

export const POLICY_EVENT_TYPES = {
  CREATED: 'policy.created',
  UPDATED: 'policy.updated',
  DELETED: 'policy.deleted',
  ACTIVATED: 'policy.activated',
  DEACTIVATED: 'policy.deactivated',
  VERSION_CREATED: 'policy.version.created',
  EMBEDDING_CREATED: 'policy.embedding.created',
  EMBEDDING_UPDATED: 'policy.embedding.updated',
  EMBEDDING_REGENERATED: 'policy.embedding.regenerated',
  RETRIEVED: 'policy.retrieved',
  SEARCH_PERFORMED: 'policy.search.performed',
  USED_BY_AGENT: 'policy.used_by_agent',
} as const;
