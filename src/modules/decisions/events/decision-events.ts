import { EventEnvelope } from '@shared/interfaces/event-envelope.interface';

/**
 * Decisions Module Event Schemas
 *
 * Defines all event types and payloads for the decisions module.
 * Critical for decision traceability and graph reconstruction.
 */

// ============================================================================
// Decision Logging Events
// ============================================================================

export interface DecisionLoggedPayload {
  decisionId: string;
  sessionId: string;
  agentId: string;
  decisionType: 'call_tool' | 'call_agent' | 'update_memory' | 'generate_output';
  parentDecisionId?: string;
  gcsPath?: string;
  status: 'success' | 'failed' | 'pending';
  claimId?: string;
}

export type DecisionLoggedEvent = EventEnvelope<DecisionLoggedPayload>;

export interface DecisionStatusChangedPayload {
  decisionId: string;
  sessionId: string;
  previousStatus: 'success' | 'failed' | 'pending';
  newStatus: 'success' | 'failed' | 'pending';
  changedBy?: string;
  reason?: string;
  claimId?: string;
}

export type DecisionStatusChangedEvent = EventEnvelope<DecisionStatusChangedPayload>;

// ============================================================================
// Decision Graph Events
// ============================================================================

export interface DecisionGraphUpdatedPayload {
  sessionId: string;
  decisionId: string;
  parentDecisionId?: string;
  graphDepth?: number;
  totalDecisions?: number;
  claimId?: string;
}

export type DecisionGraphUpdatedEvent = EventEnvelope<DecisionGraphUpdatedPayload>;

export interface DecisionGraphReconstructedPayload {
  sessionId: string;
  rootDecisionId: string;
  totalDecisions: number;
  graphDepth: number;
  reconstructedBy?: string;
  claimId?: string;
}

export type DecisionGraphReconstructedEvent = EventEnvelope<DecisionGraphReconstructedPayload>;

// ============================================================================
// Decision Storage Events
// ============================================================================

export interface DecisionStoredToGCSPayload {
  decisionId: string;
  sessionId: string;
  gcsPath: string;
  storageSize?: number;
  claimId?: string;
}

export type DecisionStoredToGCSEvent = EventEnvelope<DecisionStoredToGCSPayload>;

export interface DecisionRetrievedFromGCSPayload {
  decisionId: string;
  sessionId: string;
  gcsPath: string;
  retrievedBy?: string;
  claimId?: string;
}

export type DecisionRetrievedFromGCSEvent = EventEnvelope<DecisionRetrievedFromGCSPayload>;

// ============================================================================
// Decision Replay Events
// ============================================================================

export interface DecisionReplayedPayload {
  decisionId: string;
  sessionId: string;
  originalTimestamp: string;
  replayedAt: string;
  replayedBy?: string;
  purpose?: 'debug' | 'audit' | 'analysis';
  claimId?: string;
}

export type DecisionReplayedEvent = EventEnvelope<DecisionReplayedPayload>;

// ============================================================================
// Decision Analysis Events
// ============================================================================

export interface DecisionAnalyzedPayload {
  decisionId: string;
  sessionId: string;
  analysisType: 'performance' | 'cost' | 'accuracy' | 'traceability';
  metrics?: Record<string, any>;
  claimId?: string;
}

export type DecisionAnalyzedEvent = EventEnvelope<DecisionAnalyzedPayload>;

export interface DecisionBatchAnalyzedPayload {
  sessionId: string;
  decisionIds: string[];
  analysisType: string;
  summaryMetrics?: Record<string, any>;
  claimId?: string;
}

export type DecisionBatchAnalyzedEvent = EventEnvelope<DecisionBatchAnalyzedPayload>;

// ============================================================================
// Event Type Constants
// ============================================================================

export const DECISION_EVENT_TYPES = {
  LOGGED: 'decision.logged',
  STATUS_CHANGED: 'decision.status.changed',
  GRAPH_UPDATED: 'decision.graph.updated',
  GRAPH_RECONSTRUCTED: 'decision.graph.reconstructed',
  STORED_TO_GCS: 'decision.stored_to_gcs',
  RETRIEVED_FROM_GCS: 'decision.retrieved_from_gcs',
  REPLAYED: 'decision.replayed',
  ANALYZED: 'decision.analyzed',
  BATCH_ANALYZED: 'decision.batch.analyzed',
} as const;
