import { EventEnvelope } from '../../interfaces/event-envelope.interface';

/**
 * Event Adapter Interface
 *
 * Defines the contract for event adapters (Redis, Pub/Sub, etc.).
 * Allows the EventBusService to work with multiple adapters.
 */
export interface IEventAdapter {
  /**
   * Writes an event to the adapter's storage/transport
   *
   * @param event - Event envelope to write
   * @returns Promise that resolves when event is written
   */
  writeEvent<T>(event: EventEnvelope<T>): Promise<void>;

  /**
   * Optional: Reads events from the adapter (for consumers)
   *
   * @param options - Adapter-specific read options
   * @returns Promise that resolves with array of events
   */
  readEvents?(options?: any): Promise<EventEnvelope[]>;
}
