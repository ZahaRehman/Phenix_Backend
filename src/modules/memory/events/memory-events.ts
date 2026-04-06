import { EventEnvelope } from '@shared/interfaces/event-envelope.interface';

/**
 * Memory Module Event Schemas
 *
 * Defines all event types and payloads for the memory/embedding module.
 */

// ============================================================================
// Embedding Events
// ============================================================================

export interface EmbeddingCreatedPayload {
  embeddingId: string;
  contentId: string;
  contentType: 'claim' | 'evidence' | 'conversation' | 'document';
  model: string;
  dimension: number;
  claimId?: string;
}

export type EmbeddingCreatedEvent = EventEnvelope<EmbeddingCreatedPayload>;

export interface EmbeddingGeneratedPayload {
  embeddingId: string;
  contentId: string;
  contentType: string;
  model: string;
  processingTime?: number;
  claimId?: string;
}

export type EmbeddingGeneratedEvent = EventEnvelope<EmbeddingGeneratedPayload>;

export interface EmbeddingFailedPayload {
  contentId: string;
  contentType: string;
  error: string;
  errorCode?: string;
  claimId?: string;
}

export type EmbeddingFailedEvent = EventEnvelope<EmbeddingFailedPayload>;

// ============================================================================
// Memory Storage Events
// ============================================================================

export interface MemoryStoredPayload {
  memoryId: string;
  memoryType: 'episodic' | 'semantic' | 'procedural';
  userId: string;
  claimId?: string;
  content: string;
  embeddingId?: string;
}

export type MemoryStoredEvent = EventEnvelope<MemoryStoredPayload>;

export interface MemoryRetrievedPayload {
  memoryId: string;
  retrievalMethod: 'similarity' | 'keyword' | 'temporal';
  relevanceScore?: number;
  claimId?: string;
}

export type MemoryRetrievedEvent = EventEnvelope<MemoryRetrievedPayload>;

export interface MemoryUpdatedPayload {
  memoryId: string;
  updatedFields: string[];
  claimId?: string;
}

export type MemoryUpdatedEvent = EventEnvelope<MemoryUpdatedPayload>;

export interface MemoryDeletedPayload {
  memoryId: string;
  deletedBy: string;
  deletionReason?: string;
  claimId?: string;
}

export type MemoryDeletedEvent = EventEnvelope<MemoryDeletedPayload>;

// ============================================================================
// Vector Search Events
// ============================================================================

export interface VectorSearchPerformedPayload {
  queryId: string;
  queryType: 'semantic' | 'similarity' | 'hybrid';
  resultsCount: number;
  searchTime?: number;
  claimId?: string;
}

export type VectorSearchPerformedEvent = EventEnvelope<VectorSearchPerformedPayload>;

export interface VectorIndexUpdatedPayload {
  indexId: string;
  indexType: string;
  operation: 'insert' | 'update' | 'delete';
  itemsCount: number;
}

export type VectorIndexUpdatedEvent = EventEnvelope<VectorIndexUpdatedPayload>;

// ============================================================================
// Context Retrieval Events
// ============================================================================

export interface ContextRetrievedPayload {
  contextId: string;
  query: string;
  sourcesCount: number;
  retrievalMethod: string;
  relevanceThreshold?: number;
  claimId?: string;
}

export type ContextRetrievedEvent = EventEnvelope<ContextRetrievedPayload>;

// ============================================================================
// Event Type Constants
// ============================================================================

export const MEMORY_EVENT_TYPES = {
  EMBEDDING_CREATED: 'memory.embedding.created',
  EMBEDDING_GENERATED: 'memory.embedded',
  EMBEDDING_FAILED: 'memory.embedding.failed',
  MEMORY_STORED: 'memory.stored',
  MEMORY_RETRIEVED: 'memory.retrieved',
  MEMORY_UPDATED: 'memory.updated',
  MEMORY_DELETED: 'memory.deleted',
  VECTOR_SEARCH_PERFORMED: 'memory.vector_search.performed',
  VECTOR_INDEX_UPDATED: 'memory.vector_index.updated',
  CONTEXT_RETRIEVED: 'memory.context.retrieved',
} as const;
