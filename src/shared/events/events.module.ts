import { Module, Global } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EventEmitterModule, EventEmitter2 } from '@nestjs/event-emitter';
import { EventBusService } from './event-bus.service';
import { RedisEventAdapter } from './adapters/redis-event.adapter';
import Redis from 'ioredis';

/**
 * Events Module
 *
 * Provides event bus functionality with dual delivery:
 * - EventEmitter2 for in-memory, immediate event delivery
 * - Redis Streams for durable, cross-process event consumption
 *
 * This module is marked as @Global() so it can be imported once
 * in AppModule and used throughout the application.
 */
@Global()
@Module({
  imports: [
    // EventEmitter2 for in-memory events
    EventEmitterModule.forRoot({
      wildcard: true,
      delimiter: '.',
      maxListeners: 20,
      verboseMemoryLeak: true,
    }),
    // ConfigModule for Redis configuration
    ConfigModule,
  ],
  providers: [
    // Redis client provider
    {
      provide: 'REDIS_CLIENT',
      inject: [ConfigService],
      useFactory: (configService: ConfigService): Redis | null => {
        const redisHost = configService.get<string>('REDIS_HOST');
        const redisPort = configService.get<number>('REDIS_PORT', 6379);
        const redisPassword = configService.get<string>('REDIS_PASSWORD');
        const redisDb = configService.get<number>('REDIS_DB', 0);
        const enableRedis = configService.get<boolean>('REDIS_EVENTS_ENABLED', true);

        // Allow disabling Redis via environment variable
        if (!enableRedis) {
          return null;
        }

        try {
          return new Redis({
            host: redisHost || 'localhost',
            port: redisPort,
            password: redisPassword,
            db: redisDb,
            retryStrategy: (times: number) => {
              const delay = Math.min(times * 50, 2000);
              return delay;
            },
            maxRetriesPerRequest: 3,
            lazyConnect: true, // Don't connect immediately
            enableReadyCheck: true,
          });
        } catch (error) {
          // Return null if Redis creation fails
          // EventBusService will work with EventEmitter2 only
          return null;
        }
      },
    },
    // Redis Event Adapter (optional - only if Redis is available)
    {
      provide: RedisEventAdapter,
      inject: ['REDIS_CLIENT', ConfigService],
      useFactory: (
        redisClient: Redis | null,
        configService: ConfigService,
      ): RedisEventAdapter | null => {
        if (!redisClient) {
          return null;
        }
        return new RedisEventAdapter(configService, redisClient);
      },
    },
    // Event Bus Service (uses both EventEmitter2 and optional Redis adapter)
    {
      provide: EventBusService,
      inject: [EventEmitter2, RedisEventAdapter],
      useFactory: (
        eventEmitter: EventEmitter2,
        redisAdapter: RedisEventAdapter | null,
      ): EventBusService => {
        return new EventBusService(eventEmitter, redisAdapter || undefined);
      },
    },
  ],
  exports: [EventBusService, 'REDIS_CLIENT'],
})
export class EventsModule {}
