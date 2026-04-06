import { Injectable, Logger, Optional } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { v4 as uuidv4 } from 'uuid';
import { EventEnvelope } from '../interfaces/event-envelope.interface';
import { IEventAdapter } from './interfaces/event-adapter.interface';

/**
 * Event Bus Service
 *
 * Centralized service for creating and emitting events with standardized envelopes.
 * Emits events through:
 * 1. EventEmitter2 (in-memory, immediate delivery)
 * 2. Redis Streams adapter (durable, cross-process consumption)
 *
 * Provides a consistent interface for event-driven communication across modules.
 */
@Injectable()
export class EventBusService {
  private readonly logger = new Logger(EventBusService.name);

  constructor(
    private readonly eventEmitter: EventEmitter2,
    @Optional() private readonly redisAdapter?: IEventAdapter,
  ) {}

  /**
   * Creates a standardized event envelope with metadata
   *
   * @param type - Event type (e.g., 'claim.created')
   * @param source - Source module name (e.g., 'claims')
   * @param payload - Event-specific payload data
   * @param tenantId - Optional tenant ID
   * @param actor - Optional actor information
   * @param metadata - Optional additional metadata
   * @returns EventEnvelope instance
   */
  createEnvelope<T>(
    type: string,
    source: string,
    payload: T,
    tenantId?: string,
    actor?: { id: string; role: string },
    metadata?: Record<string, any>,
  ): EventEnvelope<T> {
    return {
      id: uuidv4(),
      type,
      source,
      timestamp: new Date().toISOString(),
      tenantId,
      actor,
      payload,
      metadata: metadata || {},
    };
  }

  /**
   * Emits an event through both EventEmitter2 (in-memory) and Redis Streams (durable)
   *
   * @param event - Event envelope to emit
   * @returns Promise that resolves when event is emitted
   */
  async emit<T>(event: EventEnvelope<T>): Promise<void> {
    try {
      this.logger.debug(`Emitting event: ${event.type}`, {
        eventId: event.id,
        source: event.source,
        tenantId: event.tenantId,
      });

      // 1. Emit event using NestJS EventEmitter2 (in-memory, immediate)
      // Events can be listened to using @OnEvent() decorator
      this.eventEmitter.emit(event.type, event);

      // 2. Persist to Redis Streams for durability and cross-process consumption
      if (this.redisAdapter) {
        try {
          await this.redisAdapter.writeEvent(event);
        } catch (redisError) {
          this.logger.warn(
            `Failed to write event to Redis Stream (continuing with in-memory only): ${event.type}`,
            {
              error: redisError.message,
              eventId: event.id,
            },
          );
        }
      }
    } catch (error) {
      this.logger.error(`Failed to emit event: ${event.type}`, {
        error: error.message,
        eventId: event.id,
        stack: error.stack,
      });
      throw error;
    }
  }

  /**
   * Convenience method to create and emit an event in one call
   *
   * @param type - Event type (e.g., 'claim.created')
   * @param source - Source module name (e.g., 'claims')
   * @param payload - Event-specific payload data
   * @param tenantId - Optional tenant ID
   * @param actor - Optional actor information
   * @param metadata - Optional additional metadata
   */
  async emitEvent<T>(
    type: string,
    source: string,
    payload: T,
    tenantId?: string,
    actor?: { id: string; role: string },
    metadata?: Record<string, any>,
  ): Promise<void> {
    const envelope = this.createEnvelope(type, source, payload, tenantId, actor, metadata);
    await this.emit(envelope);
  }
}
