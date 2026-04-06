import { EventEnvelope } from '@shared/interfaces/event-envelope.interface';

/**
 * Conversation Module Event Schemas
 *
 * Defines all event types and payloads for the conversation module.
 */

// ============================================================================
// Conversation Events
// ============================================================================

export interface ConversationCreatedPayload {
  conversationId: string;
  claimId?: string | null;
  agentId?: string | null;
  status: string;
  deviceId?: string | null;
}

export type ConversationCreatedEvent = EventEnvelope<ConversationCreatedPayload>;

export interface ConversationMessageCreatedPayload {
  messageId: string;
  conversationId: string;
  messageType: string;
}

export type ConversationMessageCreatedEvent = EventEnvelope<ConversationMessageCreatedPayload>;

// ============================================================================
// Event Type Constants
// ============================================================================

export const CONVERSATION_EVENT_TYPES = {
  CREATED: 'conversation.created',
  MESSAGE_CREATED: 'conversation.message.created',
} as const;
