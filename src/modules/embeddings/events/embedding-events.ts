import { EventEnvelope } from '@shared/interfaces/event-envelope.interface';

/**
 * Embeddings Module Event Schemas
 *
 * Defines all event types and payloads for the embeddings module.
 * Useful for monitoring vector operations and optimization.
 */

// ============================================================================
// Embedding Generation Events
// ============================================================================

export interface EmbeddingGeneratedPayload {
  embeddingId: string;
  contentType: 'evidence' | 'policy' | 'claim' | 'conversation' | 'document';
  contentId: string;
  model: string;
  dimension: number;
  processingTimeMs?: number;
  claimId?: string;
  orgId?: string;
}

export type EmbeddingGeneratedEvent = EventEnvelope<EmbeddingGeneratedPayload>;

export interface EmbeddingGenerationFailedPayload {
  contentId: string;
  contentType: string;
  error: string;
  errorCode?: string;
  model?: string;
  claimId?: string;
}

export type EmbeddingGenerationFailedEvent = EventEnvelope<EmbeddingGenerationFailedPayload>;

// ============================================================================
// Embedding Storage Events
// ============================================================================

export interface EmbeddingStoredPayload {
  embeddingId: string;
  contentId: string;
  storageType: 'postgres' | 'vertex_ai' | 'both';
  dimension: number;
  claimId?: string;
  orgId?: string;
}

export type EmbeddingStoredEvent = EventEnvelope<EmbeddingStoredPayload>;

export interface EmbeddingUpdatedPayload {
  embeddingId: string;
  contentId: string;
  previousVersion?: number;
  newVersion?: number;
  claimId?: string;
}

export type EmbeddingUpdatedEvent = EventEnvelope<EmbeddingUpdatedPayload>;

export interface EmbeddingDeletedPayload {
  embeddingId: string;
  contentId: string;
  deletedBy?: string;
  claimId?: string;
}

export type EmbeddingDeletedEvent = EventEnvelope<EmbeddingDeletedPayload>;

// ============================================================================
// Embedding Search Events
// ============================================================================

export interface EmbeddingSearchPerformedPayload {
  searchId: string;
  queryEmbeddingId?: string;
  searchType: 'similarity' | 'semantic' | 'hybrid';
  resultsCount: number;
  maxResults?: number;
  searchTimeMs?: number;
  topScore?: number;
  claimId?: string;
  orgId?: string;
}

export type EmbeddingSearchPerformedEvent = EventEnvelope<EmbeddingSearchPerformedPayload>;

export interface EmbeddingSimilarityCalculatedPayload {
  embeddingId1: string;
  embeddingId2: string;
  similarityScore: number;
  threshold?: number;
  isDuplicate?: boolean;
  claimId?: string;
}

export type EmbeddingSimilarityCalculatedEvent =
  EventEnvelope<EmbeddingSimilarityCalculatedPayload>;

// ============================================================================
// Batch Processing Events
// ============================================================================

export interface EmbeddingBatchProcessedPayload {
  batchId: string;
  contentType: string;
  totalItems: number;
  successfulItems: number;
  failedItems: number;
  processingTimeMs?: number;
  orgId?: string;
}

export type EmbeddingBatchProcessedEvent = EventEnvelope<EmbeddingBatchProcessedPayload>;

export interface EmbeddingBatchStartedPayload {
  batchId: string;
  contentType: string;
  totalItems: number;
  orgId?: string;
}

export type EmbeddingBatchStartedEvent = EventEnvelope<EmbeddingBatchStartedPayload>;

// ============================================================================
// Embedding Sync Events
// ============================================================================

export interface EmbeddingSyncedToVertexAIPayload {
  embeddingId: string;
  contentId: string;
  vertexAIIndexId?: string;
  syncTimeMs?: number;
  claimId?: string;
}

export type EmbeddingSyncedToVertexAIEvent = EventEnvelope<EmbeddingSyncedToVertexAIPayload>;

export interface EmbeddingSyncFailedPayload {
  embeddingId: string;
  contentId: string;
  error: string;
  errorCode?: string;
  claimId?: string;
}

export type EmbeddingSyncFailedEvent = EventEnvelope<EmbeddingSyncFailedPayload>;

// ============================================================================
// Event Type Constants
// ============================================================================

export const EMBEDDING_EVENT_TYPES = {
  GENERATED: 'embedding.generated',
  GENERATION_FAILED: 'embedding.generation.failed',
  STORED: 'embedding.stored',
  UPDATED: 'embedding.updated',
  DELETED: 'embedding.deleted',
  SEARCH_PERFORMED: 'embedding.search.performed',
  SIMILARITY_CALCULATED: 'embedding.similarity.calculated',
  BATCH_PROCESSED: 'embedding.batch.processed',
  BATCH_STARTED: 'embedding.batch.started',
  SYNCED_TO_VERTEX_AI: 'embedding.synced_to_vertex_ai',
  SYNC_FAILED: 'embedding.sync.failed',
} as const;
