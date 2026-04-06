import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { EventEnvelope } from '@shared/interfaces/event-envelope.interface';
import {
  ConversationCreatedPayload,
  ConversationMessageCreatedPayload,
  CONVERSATION_EVENT_TYPES,
} from '../events/conversation-events';
import { RedisChatIndexService } from '../services/redis-chat-index.service';
import { ConversationsPrismaRepository } from '../repositories/conversations.prisma.repository';
import { TenantsRepository } from '@modules/tenant/repositories/tenants.repository';

@Injectable()
export class RedisChatIndexListener {
  private readonly logger = new Logger(RedisChatIndexListener.name);
  private static readonly MAX_RETRIES = 3;
  private static readonly RETRY_DELAY_BASE_MS = 1000;

  constructor(
    private readonly redisChatIndex: RedisChatIndexService,
    private readonly conversationsRepository: ConversationsPrismaRepository,
    private readonly tenantsRepository: TenantsRepository,
  ) {}

  @OnEvent(CONVERSATION_EVENT_TYPES.CREATED)
  async handleConversationCreated(event: EventEnvelope<ConversationCreatedPayload>): Promise<void> {
    let attempt = 0;
    while (attempt < RedisChatIndexListener.MAX_RETRIES) {
      try {
        if (!event.tenantId) {
          this.logger.warn('Conversation created event missing tenantId', {
            conversationId: event.payload.conversationId,
          });
          return;
        }

        const tenant = await this.tenantsRepository.findById(event.tenantId);
        if (!tenant) {
          this.logger.warn('Tenant not found for conversation created event', {
            tenantId: event.tenantId,
            conversationId: event.payload.conversationId,
          });
          return;
        }

        const conversation = await this.conversationsRepository.findById(
          tenant.slug,
          event.payload.conversationId,
        );

        if (!conversation) {
          this.logger.warn('Conversation not found in database', {
            conversationId: event.payload.conversationId,
          });
          return;
        }

        const userId = event.actor?.id || 'unknown';
        const aiAgentId = event.payload.agentId || conversation.agentId || 'unknown';

        // if (userId === 'unknown') {
        //   this.logger.warn(
        //     'Conversation created without authenticated user, chat session not started in Redis',
        //     {
        //       conversationId: event.payload.conversationId,
        //       userName: conversation.userName,
        //     },
        //   );
        //   return;
        // }

        await this.redisChatIndex.startChatSession(event.payload.conversationId, userId, aiAgentId);

        this.logger.debug('Chat session started in Redis via event', {
          conversationId: event.payload.conversationId,
        });
        return;
      } catch (error) {
        attempt++;
        if (attempt >= RedisChatIndexListener.MAX_RETRIES) {
          this.logger.error('Failed to handle conversation created event after retries', {
            conversationId: event.payload.conversationId,
            attempts: RedisChatIndexListener.MAX_RETRIES,
            error: error instanceof Error ? error.message : String(error),
          });
          return;
        }
        this.logger.warn('Retrying conversation created event', {
          conversationId: event.payload.conversationId,
          attempt,
          error: error instanceof Error ? error.message : String(error),
        });
        await new Promise((resolve) =>
          setTimeout(resolve, RedisChatIndexListener.RETRY_DELAY_BASE_MS * attempt),
        );
      }
    }
  }

  @OnEvent(CONVERSATION_EVENT_TYPES.MESSAGE_CREATED)
  async handleConversationMessageCreated(
    event: EventEnvelope<ConversationMessageCreatedPayload>,
  ): Promise<void> {
    let attempt = 0;
    while (attempt < RedisChatIndexListener.MAX_RETRIES) {
      try {
        if (!event.tenantId) {
          this.logger.warn('Message created event missing tenantId', {
            messageId: event.payload.messageId,
          });
          return;
        }

        const tenant = await this.tenantsRepository.findById(event.tenantId);
        if (!tenant) {
          this.logger.warn('Tenant not found for message created event', {
            tenantId: event.tenantId,
            messageId: event.payload.messageId,
          });
          return;
        }

        const message = await this.conversationsRepository.findMessageById(
          tenant.slug,
          event.payload.messageId,
        );

        if (!message) {
          this.logger.warn('Message not found in database', {
            messageId: event.payload.messageId,
          });
          return;
        }

        const sender: 'user' | 'ai' = event.payload.messageType === 'user' ? 'user' : 'ai';

        await this.redisChatIndex.appendMessage(
          event.payload.conversationId,
          sender,
          message.content,
        );

        this.logger.debug('Message appended to Redis via event', {
          conversationId: event.payload.conversationId,
          messageId: event.payload.messageId,
        });
        return;
      } catch (error) {
        attempt++;
        if (attempt >= RedisChatIndexListener.MAX_RETRIES) {
          this.logger.error('Failed to handle message created event after retries', {
            messageId: event.payload.messageId,
            attempts: RedisChatIndexListener.MAX_RETRIES,
            error: error instanceof Error ? error.message : String(error),
          });
          return;
        }
        this.logger.warn('Retrying message created event', {
          messageId: event.payload.messageId,
          attempt,
          error: error instanceof Error ? error.message : String(error),
        });
        await new Promise((resolve) =>
          setTimeout(resolve, RedisChatIndexListener.RETRY_DELAY_BASE_MS * attempt),
        );
      }
    }
  }
}
