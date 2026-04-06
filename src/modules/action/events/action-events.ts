import { EventEnvelope } from '@shared/interfaces/event-envelope.interface';

/**
 * Action Module Event Schemas
 *
 * Defines all event types and payloads for the action/workflow module.
 */

// ============================================================================
// Action Trigger Events
// ============================================================================

export interface ActionTriggeredPayload {
  actionId: string;
  actionType: string;
  triggeredBy: string;
  triggerReason?: string;
  context?: Record<string, any>;
  claimId?: string;
}

export type ActionTriggeredEvent = EventEnvelope<ActionTriggeredPayload>;

export interface ActionCompletedPayload {
  actionId: string;
  actionType: string;
  status: 'success' | 'failed' | 'partial';
  completedBy?: string;
  result?: Record<string, any>;
  error?: string;
  claimId?: string;
}

export type ActionCompletedEvent = EventEnvelope<ActionCompletedPayload>;

export interface ActionFailedPayload {
  actionId: string;
  actionType: string;
  error: string;
  errorCode?: string;
  retryable: boolean;
  claimId?: string;
}

export type ActionFailedEvent = EventEnvelope<ActionFailedPayload>;

export interface WorkflowStartedPayload {
  workflowId: string;
  workflowType: string;
  startedBy: string;
  claimId?: string;
  initialContext?: Record<string, any>;
}

export type WorkflowStartedEvent = EventEnvelope<WorkflowStartedPayload>;

export interface WorkflowStepCompletedPayload {
  workflowId: string;
  stepId: string;
  stepType: string;
  status: 'success' | 'failed' | 'skipped';
  result?: Record<string, any>;
}

export type WorkflowStepCompletedEvent = EventEnvelope<WorkflowStepCompletedPayload>;

export interface WorkflowCompletedPayload {
  workflowId: string;
  workflowType: string;
  status: 'success' | 'failed' | 'cancelled';
  completedAt: string;
  totalSteps: number;
  successfulSteps: number;
  claimId?: string;
}

export type WorkflowCompletedEvent = EventEnvelope<WorkflowCompletedPayload>;

export interface WorkflowCancelledPayload {
  workflowId: string;
  workflowType: string;
  cancelledBy: string;
  reason?: string;
  claimId?: string;
}

export type WorkflowCancelledEvent = EventEnvelope<WorkflowCancelledPayload>;

// ============================================================================
// Notification Events
// ============================================================================

export interface NotificationSentPayload {
  notificationId: string;
  recipientId: string;
  notificationType: 'email' | 'sms' | 'push' | 'in_app';
  channel: string;
  status: 'sent' | 'failed' | 'pending';
  claimId?: string;
}

export type NotificationSentEvent = EventEnvelope<NotificationSentPayload>;

// ============================================================================
// External Service Events
// ============================================================================

export interface ExternalServiceCalledPayload {
  serviceId: string;
  serviceName: string;
  endpoint: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  statusCode?: number;
  responseTime?: number;
  claimId?: string;
}

export type ExternalServiceCalledEvent = EventEnvelope<ExternalServiceCalledPayload>;

// ============================================================================
// Event Type Constants
// ============================================================================

export const ACTION_EVENT_TYPES = {
  TRIGGERED: 'action.triggered',
  COMPLETED: 'action.completed',
  FAILED: 'action.failed',
  WORKFLOW_STARTED: 'action.workflow.started',
  WORKFLOW_STEP_COMPLETED: 'action.workflow.step.completed',
  WORKFLOW_COMPLETED: 'action.workflow.completed',
  WORKFLOW_CANCELLED: 'action.workflow.cancelled',
  NOTIFICATION_SENT: 'action.notification.sent',
  EXTERNAL_SERVICE_CALLED: 'action.external_service.called',
} as const;
