/**
 * Example: Redis Streams Event Consumer
 *
 * This example shows how to consume events from Redis Streams
 * in a separate worker process or background service.
 */

import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { RedisEventAdapter } from '../adapters/redis-event.adapter';
import { EventEnvelope } from '../../interfaces/event-envelope.interface';
import { ClaimCreatedEvent } from '@modules/claims/events/claim-events';

/**
 * Example worker service that consumes events from Redis Streams
 */
@Injectable()
export class RedisEventConsumerExample implements OnModuleInit {
  private readonly logger = new Logger(RedisEventConsumerExample.name);
  private isRunning = false;

  constructor(private readonly redisAdapter: RedisEventAdapter) {}

  async onModuleInit() {
    // Start consuming events
    this.startConsuming();
  }

  /**
   * Start consuming events from Redis Streams
   */
  private async startConsuming() {
    this.isRunning = true;
    this.logger.log('Starting Redis event consumer...');

    while (this.isRunning) {
      try {
        // Read events from Redis Stream
        const events = await this.redisAdapter.readEvents({
          groupName: 'phenix:event-consumers',
          consumerName: `worker-${process.pid}`,
          count: 10,
          block: 1000, // Block for 1 second if no events
        });

        if (events.length > 0) {
          this.logger.debug(`Processing ${events.length} events from Redis Stream`);

          // Process each event
          for (const event of events) {
            await this.processEvent(event);
          }
        }
      } catch (error) {
        this.logger.error('Error consuming events from Redis Stream', {
          error: error.message,
          stack: error.stack,
        });

        // Wait before retrying
        await new Promise((resolve) => setTimeout(resolve, 5000));
      }
    }
  }

  /**
   * Process a single event
   */
  private async processEvent(event: EventEnvelope<any>) {
    try {
      this.logger.debug(`Processing event: ${event.type}`, {
        eventId: event.id,
        source: event.source,
        tenantId: event.tenantId,
      });

      // Handle different event types
      switch (event.type) {
        case 'claim.created':
          await this.handleClaimCreated(event as ClaimCreatedEvent);
          break;
        case 'claim.updated':
          await this.handleClaimUpdated(event);
          break;
        // Add more event handlers as needed
        default:
          this.logger.debug(`No handler for event type: ${event.type}`);
      }
    } catch (error) {
      this.logger.error(`Failed to process event: ${event.type}`, {
        error: error.message,
        eventId: event.id,
      });
      // Optionally: send to dead letter queue
    }
  }

  /**
   * Handle claim.created events
   */
  private async handleClaimCreated(event: ClaimCreatedEvent) {
    const { claimId, createdBy, status } = event.payload;
    this.logger.log(`Processing claim creation: ${claimId}`, {
      createdBy,
      status,
      tenantId: event.tenantId,
    });

    // Example: Send notification, update analytics, etc.
    // await this.notificationService.sendClaimCreatedNotification(claimId);
  }

  /**
   * Handle claim.updated events
   */
  private async handleClaimUpdated(event: EventEnvelope<any>) {
    this.logger.log(`Processing claim update: ${event.payload.claimId}`);
    // Handle update logic
  }

  /**
   * Stop consuming events (for graceful shutdown)
   */
  async stopConsuming() {
    this.isRunning = false;
    this.logger.log('Stopping Redis event consumer...');
  }
}
