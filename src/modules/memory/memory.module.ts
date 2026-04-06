import { Module, forwardRef } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { ConversationsController } from './conversations.controller';
import { ConversationsService } from './conversations.service';
import { ConversationsPrismaRepository } from './repositories/conversations.prisma.repository';
import { TenantModule } from '@modules/tenant/tenant.module';
import { EventsModule } from '@shared/events/events.module';
import { AuditModule } from '@shared/audit/audit.module';
import { ClaimsModule } from '@modules/claims/claims.module';
import { RedisChatIndexService } from './services/redis-chat-index.service';
import { RedisChatIndexListener } from './listeners/redis-chat-index.listener';
import { ConversationsGateway } from './gateways/conversations.gateway';
import { SocketChatListener } from './listeners/socket-chat.listener';
import { SocketChatService } from './services/socket-chat.service';
import { SocketTenantGuard } from './guards/socket-tenant.guard';

@Module({
  imports: [ConfigModule, TenantModule, EventsModule, AuditModule, forwardRef(() => ClaimsModule)],
  controllers: [ConversationsController],
  providers: [
    ConversationsService,
    ConversationsPrismaRepository,
    {
      provide: 'IConversationsService',
      useClass: ConversationsService,
    },
    SocketChatService,
    SocketTenantGuard,
    ConversationsGateway,
    SocketChatListener,
    {
      provide: 'REDIS_CHAT_CLIENT',
      inject: [ConfigService],
      useFactory: (configService: ConfigService): Redis | null => {
        const redisHost = configService.get<string>('REDIS_HOST');
        const redisPort = configService.get<number>('REDIS_PORT', 6379);
        const redisPassword = configService.get<string>('REDIS_PASSWORD');
        const redisDb = configService.get<number>('REDIS_DB', 0);
        const enableRedis = configService.get<boolean>('REDIS_EVENTS_ENABLED', true);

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
            lazyConnect: true,
            enableReadyCheck: true,
          });
        } catch (error) {
          return null;
        }
      },
    },
    {
      provide: RedisChatIndexService,
      inject: ['REDIS_CHAT_CLIENT', ConfigService],
      useFactory: (redisClient: Redis | null, configService: ConfigService) => {
        if (!redisClient) {
          throw new Error('Redis chat client is required but not available');
        }
        return new RedisChatIndexService(redisClient, configService);
      },
    },
    RedisChatIndexListener,
  ],
  exports: [ConversationsService, 'IConversationsService', RedisChatIndexService],
})
export class MemoryModule {}
