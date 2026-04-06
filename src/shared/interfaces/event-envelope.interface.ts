/**
 * Event Envelope Interface
 *
 * Wrapper for all system events with standardized metadata.
 * Ensures consistent event structure across all modules.
 *
 * @template T - The payload type specific to each event
 */
export interface EventEnvelope<T = any> {
  /**
   * Unique identifier for this event (UUID)
   */
  id: string;

  /**
   * Event type using dot notation (e.g., 'claim.created', 'voice.transcribed')
   */
  type: string;

  /**
   * Source module that emitted the event (e.g., 'claims', 'voice', 'auth')
   */
  source: string;

  /**
   * ISO 8601 timestamp when the event occurred
   */
  timestamp: string;

  /**
   * Tenant ID (optional, for multi-tenant systems)
   */
  tenantId?: string;

  /**
   * Actor who triggered the event (optional)
   */
  actor?: {
    id: string;
    role: string;
  };

  /**
   * Event-specific payload data
   */
  payload: T;

  /**
   * Additional metadata (correlation IDs, trace IDs, etc.)
   */
  metadata?: Record<string, any>;
}
