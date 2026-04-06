import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { EventEnvelope } from '../../interfaces/event-envelope.interface';
import { IEventAdapter } from '../interfaces/event-adapter.interface';

/**
 * Redis Streams Event Adapter
 *
 * Handles durable event publishing to Redis Streams.
 * Provides consumer group management and event reading capabilities.
 */
@Injectable()
export class RedisEventAdapter implements IEventAdapter, OnModuleInit {
  private readonly logger = new Logger(RedisEventAdapter.name);
  private readonly redis: Redis;
  private readonly streamName: string;
  private readonly maxStreamLength?: number;
  private readonly defaultConsumerGroup: string;

  constructor(
    private readonly configService: ConfigService,
    redisClient?: Redis, // Allow injection for testing
  ) {
    // Use provided client or create new one
    this.redis =
      redisClient ||
      new Redis({
        host: this.configService.get<string>('REDIS_HOST', 'localhost'),
        port: this.configService.get<number>('REDIS_PORT', 6379),
        password: this.configService.get<string>('REDIS_PASSWORD'),
        db: this.configService.get<number>('REDIS_DB', 0),
        retryStrategy: (times: number) => {
          const delay = Math.min(times * 50, 2000);
          return delay;
        },
        maxRetriesPerRequest: 3,
      });

    this.streamName =
      this.configService.get<string>('REDIS_EVENT_STREAM_NAME', 'phenix:events') || 'phenix:events';

    this.maxStreamLength = this.configService.get<number>('REDIS_EVENT_STREAM_MAX_LENGTH');

    this.defaultConsumerGroup =
      this.configService.get<string>('REDIS_EVENT_CONSUMER_GROUP', 'phenix:event-consumers') ||
      'phenix:event-consumers';
  }

  async onModuleInit() {
    try {
      // Verify Redis connection
      await this.redis.ping();
      this.logger.log('Redis connection established');

      // Create default consumer group if it doesn't exist
      await this.createConsumerGroupIfNotExists(this.streamName, this.defaultConsumerGroup);
    } catch (error) {
      this.logger.error('Failed to initialize Redis adapter', {
        error: error.message,
      });
      // Don't throw - allow app to start even if Redis is unavailable
      // Events will still work via EventEmitter2
    }
  }

  /**
   * Writes an event to Redis Streams using XADD
   *
   * @param event - Event envelope to write
   */
  async writeEvent<T>(event: EventEnvelope<T>): Promise<void> {
    try {
      const eventData = {
        id: event.id,
        type: event.type,
        source: event.source,
        timestamp: event.timestamp,
        tenantId: event.tenantId || '',
        actor: event.actor ? JSON.stringify(event.actor) : '',
        payload: JSON.stringify(event.payload),
        metadata: JSON.stringify(event.metadata || {}),
      };

      // XADD command: XADD stream * field1 value1 field2 value2 ...
      // Use event ID as stream ID for deduplication, or * for auto-generation
      const streamId = '*'; // Auto-generate ID based on timestamp

      // Build arguments array with proper typing
      const args: Array<string | number> = [this.streamName, streamId];
      Object.entries(eventData).forEach(([key, value]) => {
        args.push(key, value as string);
      });

      // Add max length if configured (for automatic cleanup)
      if (this.maxStreamLength) {
        args.push('MAXLEN', '~', this.maxStreamLength);
      }

      // Use call with proper typing for ioredis xadd
      await (this.redis.xadd as any)(...args);

      this.logger.debug(`Event written to Redis Stream: ${event.type}`, {
        eventId: event.id,
        streamName: this.streamName,
      });
    } catch (error) {
      this.logger.error(`Failed to write event to Redis Stream: ${event.type}`, {
        error: error.message,
        eventId: event.id,
        stack: error.stack,
      });
      // Don't throw - allow EventEmitter2 to continue working
      // This ensures graceful degradation if Redis is unavailable
    }
  }

  /**
   * Creates a consumer group if it doesn't exist
   *
   * @param streamName - Name of the Redis Stream
   * @param groupName - Name of the consumer group
   */
  async createConsumerGroupIfNotExists(streamName: string, groupName: string): Promise<void> {
    try {
      // XGROUP CREATE stream group id [MKSTREAM]
      // Use '$' to start from new messages, '0' to read from beginning
      await this.redis.xgroup(
        'CREATE',
        streamName,
        groupName,
        '0',
        'MKSTREAM', // Create stream if it doesn't exist
      );
      this.logger.debug(`Consumer group created: ${groupName}`, {
        streamName,
        groupName,
      });
    } catch (error) {
      // Ignore BUSYGROUP error (group already exists)
      if (error.message?.includes('BUSYGROUP')) {
        this.logger.debug(`Consumer group already exists: ${groupName}`, {
          streamName,
          groupName,
        });
        return;
      }

      // Log other errors but don't throw
      this.logger.warn(`Failed to create consumer group: ${groupName}`, {
        error: error.message,
        streamName,
        groupName,
      });
    }
  }

  /**
   * Reads events from Redis Streams using consumer group
   *
   * @param options - Read options
   * @returns Array of event envelopes
   */
  async readEvents(options?: {
    groupName?: string;
    consumerName?: string;
    count?: number;
    block?: number; // Block time in milliseconds
  }): Promise<EventEnvelope[]> {
    const groupName = options?.groupName || this.defaultConsumerGroup;
    const consumerName =
      options?.consumerName ||
      `consumer-${typeof process !== 'undefined' ? process.pid : Date.now()}-${Date.now()}`;
    const count = options?.count || 10;
    const block = options?.block || 1000; // Block for 1 second

    try {
      // XREADGROUP GROUP group consumer [BLOCK ms] [COUNT count] STREAMS key [key ...] id [id ...]
      // Use '>' to read pending messages for this consumer
      const results = (await this.redis.xreadgroup(
        'GROUP',
        groupName,
        consumerName,
        'COUNT',
        count,
        'BLOCK',
        block,
        'STREAMS',
        this.streamName,
        '>', // Read new messages
      )) as Array<[string, Array<[string, string[]]>]> | null;

      if (!results || results.length === 0) {
        return [];
      }

      const events: EventEnvelope[] = [];

      // results format: [[streamName, [[id, [field, value, field, value, ...]]]]]
      for (const [, messages] of results) {
        for (const [messageId, fields] of messages) {
          try {
            // Parse fields array into object
            const eventData: any = {};
            for (let i = 0; i < fields.length; i += 2) {
              eventData[fields[i]] = fields[i + 1];
            }

            // Reconstruct event envelope
            const event: EventEnvelope = {
              id: eventData.id || messageId,
              type: eventData.type,
              source: eventData.source,
              timestamp: eventData.timestamp,
              tenantId: eventData.tenantId || undefined,
              actor: eventData.actor ? JSON.parse(eventData.actor) : undefined,
              payload: JSON.parse(eventData.payload),
              metadata: eventData.metadata ? JSON.parse(eventData.metadata) : {},
            };

            events.push(event);

            // Acknowledge message processing
            await this.redis.xack(this.streamName, groupName, messageId);
          } catch (parseError) {
            this.logger.error('Failed to parse event from Redis Stream', {
              error: parseError.message,
              messageId,
              streamName: this.streamName,
            });
          }
        }
      }

      return events;
    } catch (error) {
      // Handle NOGROUP error (group doesn't exist)
      if (error.message?.includes('NOGROUP')) {
        // Try to create the group and retry
        await this.createConsumerGroupIfNotExists(this.streamName, groupName);
        // Retry once
        return this.readEvents(options);
      }

      this.logger.error('Failed to read events from Redis Stream', {
        error: error.message,
        streamName: this.streamName,
        groupName,
      });

      return [];
    }
  }

  /**
   * Gets Redis connection status
   */
  async getStatus(): Promise<{ connected: boolean; streamName: string }> {
    try {
      await this.redis.ping();
      return { connected: true, streamName: this.streamName };
    } catch {
      return { connected: false, streamName: this.streamName };
    }
  }

  /**
   * Closes Redis connection (for graceful shutdown)
   */
  async onModuleDestroy() {
    if (this.redis && this.redis.status !== 'end') {
      await this.redis.quit();
      this.logger.log('Redis connection closed');
    }
  }
}
