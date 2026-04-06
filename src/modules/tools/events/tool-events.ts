import { EventEnvelope } from '@shared/interfaces/event-envelope.interface';

/**
 * Tools Module Event Schemas
 *
 * Defines all event types and payloads for the tools module.
 * Useful for debugging agent-tool interactions and monitoring performance.
 */

// ============================================================================
// Tool Execution Events
// ============================================================================

export interface ToolExecutedPayload {
  toolId: string;
  toolName: string;
  agentId: string;
  sessionId: string;
  input: Record<string, any>;
  output?: Record<string, any>;
  executionTimeMs?: number;
  status: 'success' | 'failed';
  claimId?: string;
}

export type ToolExecutedEvent = EventEnvelope<ToolExecutedPayload>;

export interface ToolExecutionFailedPayload {
  toolId: string;
  toolName: string;
  agentId: string;
  sessionId: string;
  error: string;
  errorCode?: string;
  input?: Record<string, any>;
  retryable: boolean;
  claimId?: string;
}

export type ToolExecutionFailedEvent = EventEnvelope<ToolExecutionFailedPayload>;

// ============================================================================
// Tool Registration Events
// ============================================================================

export interface ToolRegisteredPayload {
  toolId: string;
  toolName: string;
  toolType: string;
  description?: string;
  registeredBy?: string;
}

export type ToolRegisteredEvent = EventEnvelope<ToolRegisteredPayload>;

export interface ToolUnregisteredPayload {
  toolId: string;
  toolName: string;
  unregisteredBy?: string;
  reason?: string;
}

export type ToolUnregisteredEvent = EventEnvelope<ToolUnregisteredPayload>;

export interface ToolUpdatedPayload {
  toolId: string;
  toolName: string;
  updatedFields: string[];
  previousValues?: Record<string, any>;
  updatedBy?: string;
}

export type ToolUpdatedEvent = EventEnvelope<ToolUpdatedPayload>;

// ============================================================================
// Tool Caching Events
// ============================================================================

export interface ToolResultCachedPayload {
  toolId: string;
  toolName: string;
  cacheKey: string;
  cacheTTL?: number;
  sessionId?: string;
}

export type ToolResultCachedEvent = EventEnvelope<ToolResultCachedPayload>;

export interface ToolCacheHitPayload {
  toolId: string;
  toolName: string;
  cacheKey: string;
  savedTimeMs?: number;
  sessionId?: string;
}

export type ToolCacheHitEvent = EventEnvelope<ToolCacheHitPayload>;

export interface ToolCacheMissPayload {
  toolId: string;
  toolName: string;
  cacheKey: string;
  sessionId?: string;
}

export type ToolCacheMissEvent = EventEnvelope<ToolCacheMissPayload>;

// ============================================================================
// Tool Validation Events
// ============================================================================

export interface ToolInputValidatedPayload {
  toolId: string;
  toolName: string;
  validationStatus: 'valid' | 'invalid' | 'warning';
  validationErrors?: string[];
  input?: Record<string, any>;
}

export type ToolInputValidatedEvent = EventEnvelope<ToolInputValidatedPayload>;

export interface ToolOutputValidatedPayload {
  toolId: string;
  toolName: string;
  validationStatus: 'valid' | 'invalid' | 'warning';
  validationErrors?: string[];
  output?: Record<string, any>;
}

export type ToolOutputValidatedEvent = EventEnvelope<ToolOutputValidatedPayload>;

// ============================================================================
// Tool Performance Events
// ============================================================================

export interface ToolPerformanceMeasuredPayload {
  toolId: string;
  toolName: string;
  executionTimeMs: number;
  memoryUsage?: number;
  success: boolean;
  sessionId?: string;
}

export type ToolPerformanceMeasuredEvent = EventEnvelope<ToolPerformanceMeasuredPayload>;

// ============================================================================
// Event Type Constants
// ============================================================================

export const TOOL_EVENT_TYPES = {
  EXECUTED: 'tool.executed',
  EXECUTION_FAILED: 'tool.execution.failed',
  REGISTERED: 'tool.registered',
  UNREGISTERED: 'tool.unregistered',
  UPDATED: 'tool.updated',
  RESULT_CACHED: 'tool.result.cached',
  CACHE_HIT: 'tool.cache.hit',
  CACHE_MISS: 'tool.cache.miss',
  INPUT_VALIDATED: 'tool.input.validated',
  OUTPUT_VALIDATED: 'tool.output.validated',
  PERFORMANCE_MEASURED: 'tool.performance.measured',
} as const;
