import { EventEnvelope } from '@shared/interfaces/event-envelope.interface';

/**
 * Agents Module Event Schemas
 *
 * Defines all event types and payloads for the agents module.
 * Critical for traceability in the agentic architecture.
 */

// ============================================================================
// Agent Lifecycle Events
// ============================================================================

export interface AgentCreatedPayload {
  agentId: string;
  agentType: 'voice' | 'action' | 'evaluation' | 'policy' | 'admin';
  agentName: string;
  orgId?: string;
  createdBy?: string;
}

export type AgentCreatedEvent = EventEnvelope<AgentCreatedPayload>;

export interface AgentUpdatedPayload {
  agentId: string;
  updatedFields: string[];
  previousValues?: Record<string, any>;
  updatedBy?: string;
}

export type AgentUpdatedEvent = EventEnvelope<AgentUpdatedPayload>;

export interface AgentActivatedPayload {
  agentId: string;
  activatedBy?: string;
}

export type AgentActivatedEvent = EventEnvelope<AgentActivatedPayload>;

export interface AgentDeactivatedPayload {
  agentId: string;
  reason?: string;
  deactivatedBy?: string;
}

export type AgentDeactivatedEvent = EventEnvelope<AgentDeactivatedPayload>;

// ============================================================================
// Agent Decision Events
// ============================================================================

export interface AgentDecisionStartedPayload {
  decisionId: string;
  agentId: string;
  sessionId: string;
  decisionType: 'call_tool' | 'call_agent' | 'update_memory' | 'generate_output';
  target?: string;
  input?: Record<string, any>;
  claimId?: string;
}

export type AgentDecisionStartedEvent = EventEnvelope<AgentDecisionStartedPayload>;

export interface AgentDecisionCompletedPayload {
  decisionId: string;
  agentId: string;
  sessionId: string;
  decisionType: string;
  status: 'success' | 'failed';
  output?: Record<string, any>;
  executionTimeMs?: number;
  claimId?: string;
}

export type AgentDecisionCompletedEvent = EventEnvelope<AgentDecisionCompletedPayload>;

export interface AgentDecisionFailedPayload {
  decisionId: string;
  agentId: string;
  sessionId: string;
  error: string;
  errorCode?: string;
  retryable: boolean;
  claimId?: string;
}

export type AgentDecisionFailedEvent = EventEnvelope<AgentDecisionFailedPayload>;

// ============================================================================
// Agent Interaction Events
// ============================================================================

export interface AgentCalledPayload {
  callerAgentId: string;
  targetAgentId: string;
  sessionId: string;
  reason?: string;
  context?: Record<string, any>;
  claimId?: string;
}

export type AgentCalledEvent = EventEnvelope<AgentCalledPayload>;

export interface AgentReasoningCompletedPayload {
  agentId: string;
  sessionId: string;
  reasoningSteps: number;
  reasoningTrace?: Record<string, any>;
  finalDecision?: string;
  claimId?: string;
}

export type AgentReasoningCompletedEvent = EventEnvelope<AgentReasoningCompletedPayload>;

// ============================================================================
// Agent Prompt Events
// ============================================================================

export interface AgentPromptUpdatedPayload {
  agentId: string;
  promptId: string;
  promptVersion: string;
  updatedBy?: string;
  changes?: string[];
}

export type AgentPromptUpdatedEvent = EventEnvelope<AgentPromptUpdatedPayload>;

export interface AgentPromptVersionCreatedPayload {
  agentId: string;
  promptId: string;
  promptVersion: string;
  previousVersion?: string;
  createdBy?: string;
}

export type AgentPromptVersionCreatedEvent = EventEnvelope<AgentPromptVersionCreatedPayload>;

// ============================================================================
// Agent Session Events
// ============================================================================

export interface AgentSessionStartedPayload {
  agentId: string;
  sessionId: string;
  claimId?: string;
  context?: Record<string, any>;
}

export type AgentSessionStartedEvent = EventEnvelope<AgentSessionStartedPayload>;

export interface AgentSessionEndedPayload {
  agentId: string;
  sessionId: string;
  duration?: number;
  decisionsCount?: number;
  claimId?: string;
}

export type AgentSessionEndedEvent = EventEnvelope<AgentSessionEndedPayload>;

// ============================================================================
// Event Type Constants
// ============================================================================

export const AGENT_EVENT_TYPES = {
  CREATED: 'agent.created',
  UPDATED: 'agent.updated',
  ACTIVATED: 'agent.activated',
  DEACTIVATED: 'agent.deactivated',
  DECISION_STARTED: 'agent.decision.started',
  DECISION_COMPLETED: 'agent.decision.completed',
  DECISION_FAILED: 'agent.decision.failed',
  CALLED: 'agent.called',
  REASONING_COMPLETED: 'agent.reasoning.completed',
  PROMPT_UPDATED: 'agent.prompt.updated',
  PROMPT_VERSION_CREATED: 'agent.prompt.version.created',
  SESSION_STARTED: 'agent.session.started',
  SESSION_ENDED: 'agent.session.ended',
} as const;
