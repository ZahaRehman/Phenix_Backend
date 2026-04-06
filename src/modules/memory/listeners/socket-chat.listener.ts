import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { EventEnvelope } from '@shared/interfaces/event-envelope.interface';
import {
  ConversationCreatedPayload,
  ConversationMessageCreatedPayload,
  CONVERSATION_EVENT_TYPES,
} from '../events/conversation-events';
import { ConversationsPrismaRepository } from '../repositories/conversations.prisma.repository';
import { TenantsRepository } from '@modules/tenant/repositories/tenants.repository';
import { SocketChatService } from '../services/socket-chat.service';
import { ConversationsGateway } from '../gateways/conversations.gateway';
import { RedisChatIndexService } from '../services/redis-chat-index.service';
import { Server } from 'socket.io';
import { ConversationMessageRecord } from '../repositories/conversations.prisma.repository';

@Injectable()
export class SocketChatListener {
  private readonly logger = new Logger(SocketChatListener.name);
  private static readonly MAX_RETRIES = 3;
  private static readonly RETRY_DELAY_BASE_MS = 1000;
  private static readonly CACHE_TIMESTAMP_TOLERANCE_MS = 5000;

  constructor(
    private readonly socketChatService: SocketChatService,
    private readonly conversationsRepository: ConversationsPrismaRepository,
    private readonly tenantsRepository: TenantsRepository,
    private readonly redisChatIndex: RedisChatIndexService,
    @Inject(forwardRef(() => ConversationsGateway))
    private readonly conversationsGateway: ConversationsGateway,
  ) {}

  @OnEvent(CONVERSATION_EVENT_TYPES.MESSAGE_CREATED)
  async handleConversationMessageCreated(
    event: EventEnvelope<ConversationMessageCreatedPayload>,
  ): Promise<void> {
    this.logger.log('=== SocketChatListener: Received message created event ===', {
      messageId: event.payload.messageId,
      conversationId: event.payload.conversationId,
      tenantId: event.tenantId,
      eventType: event.type,
      eventId: event.id,
    });

    let attempt = 0;
    while (attempt < SocketChatListener.MAX_RETRIES) {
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

        // Try to get message from Redis cache first, fallback to database
        const { message, cacheHit } = await this.getMessageWithCache(
          event.payload.conversationId,
          event.payload.messageId,
          tenant.slug,
        );

        if (!message) {
          this.logger.warn('Message not found in cache or database', {
            messageId: event.payload.messageId,
            conversationId: event.payload.conversationId,
          });
          return;
        }

        const server: Server | undefined = this.conversationsGateway?.server;
        if (!server) {
          this.logger.error('Socket.IO server not available in gateway', {
            messageId: event.payload.messageId,
            conversationId: event.payload.conversationId,
            gatewayExists: !!this.conversationsGateway,
          });
          return;
        }

        const roomName = this.socketChatService.getRoomName(event.payload.conversationId);
        const { clientCount, canCheckRoom } = this.getRoomClientCount(server, roomName);

        const messageEvent = this.socketChatService.createMessageReceivedEvent(
          event.payload.conversationId,
          message,
        );

        if (canCheckRoom && clientCount === 0) {
          this.logger.debug('No clients in room, skipping broadcast', {
            roomName,
            conversationId: event.payload.conversationId,
            messageId: event.payload.messageId,
          });
          return;
        }

        this.logger.log('Broadcasting message to room', {
          roomName,
          conversationId: event.payload.conversationId,
          messageId: event.payload.messageId,
          clientCount: canCheckRoom ? clientCount : 'unknown',
          canCheckRoom,
          cacheHit,
        });

        server.to(roomName).emit('message_received', messageEvent);

        this.logger.log('Message broadcasted via Socket.IO', {
          conversationId: event.payload.conversationId,
          messageId: event.payload.messageId,
          roomName,
          clientCount: canCheckRoom ? clientCount : 'unknown',
          cacheHit,
        });
        return;
      } catch (error) {
        attempt++;
        if (attempt >= SocketChatListener.MAX_RETRIES) {
          this.logger.error('Failed to handle message created event after retries', {
            messageId: event.payload.messageId,
            attempts: SocketChatListener.MAX_RETRIES,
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
          setTimeout(resolve, SocketChatListener.RETRY_DELAY_BASE_MS * attempt),
        );
      }
    }
  }

  private async getMessageWithCache(
    conversationId: string,
    messageId: string,
    tenantSlug: string,
  ): Promise<{ message: ConversationMessageRecord | null; cacheHit: boolean }> {
    // First, get the message from database to know what we're looking for
    // This ensures we have the source of truth for content and messageType
    let databaseMessage: ConversationMessageRecord | null = null;
    try {
      databaseMessage = await this.conversationsRepository.findMessageById(tenantSlug, messageId);
      if (!databaseMessage) {
        this.logger.warn('Message not found in database', {
          messageId,
          conversationId,
        });
        return { message: null, cacheHit: false };
      }
    } catch (databaseError) {
      this.logger.error('Database lookup failed', {
        messageId,
        conversationId,
        error: databaseError instanceof Error ? databaseError.message : String(databaseError),
      });
      return { message: null, cacheHit: false };
    }

    // Try Redis cache to see if we can use it (for performance)
    // Match by content and timestamp to ensure we get the right message
    try {
      const chatVisualization = await this.redisChatIndex.getChatVisualization(conversationId);

      if (
        chatVisualization?.messages &&
        Array.isArray(chatVisualization.messages) &&
        chatVisualization.messages.length > 0
      ) {
        // Search for matching message in Redis by content
        // This handles cases where messages might be out of order
        const matchingRedisMessage = chatVisualization.messages.find(
          (redisMsg) => redisMsg.message === databaseMessage.content,
        );

        if (matchingRedisMessage) {
          const redisMessageTimestamp = matchingRedisMessage.timestamp;
          const databaseTimestamp =
            databaseMessage.timestampMs || databaseMessage.createdAt.getTime();
          const timestampDifference = Math.abs(databaseTimestamp - redisMessageTimestamp);
          const isRecentMessage =
            timestampDifference < SocketChatListener.CACHE_TIMESTAMP_TOLERANCE_MS;

          // Use cached message if timestamps are close (within tolerance)
          // Use database messageType as source of truth (handles 'assistant', 'admin_guidance', 'system')
          if (isRecentMessage) {
            const cachedMessage: ConversationMessageRecord = {
              id: messageId,
              conversationId,
              messageType: databaseMessage.messageType, // Use database messageType as source of truth
              content: matchingRedisMessage.message,
              timestampMs: redisMessageTimestamp,
              createdAt: new Date(redisMessageTimestamp),
            };

            this.logger.debug('Message matched in Redis cache by content', {
              messageId,
              conversationId,
              timestamp: redisMessageTimestamp,
              timestampDifference,
              messageType: cachedMessage.messageType,
            });

            return { message: cachedMessage, cacheHit: true };
          } else {
            this.logger.debug('Redis message found but timestamp mismatch, using database', {
              messageId,
              conversationId,
              timestampDifference,
            });
          }
        } else {
          this.logger.debug('Message not found in Redis cache by content, using database', {
            messageId,
            conversationId,
            redisMessageCount: chatVisualization.messages.length,
          });
        }
      }
    } catch (redisError) {
      this.logger.debug('Redis cache lookup failed, using database', {
        messageId,
        conversationId,
        error: redisError instanceof Error ? redisError.message : String(redisError),
      });
    }

    // Always return database message as source of truth
    this.logger.debug('Message retrieved from database', {
      messageId,
      conversationId,
      messageType: databaseMessage.messageType,
    });
    return { message: databaseMessage, cacheHit: false };
  }

  private getRoomClientCount(
    server: Server,
    roomName: string,
  ): { clientCount: number; canCheckRoom: boolean } {
    let clientCount = 0;
    let canCheckRoom = false;

    try {
      if (server.sockets?.adapter) {
        const room = server.sockets.adapter.rooms.get(roomName);
        clientCount = room ? room.size : 0;
        canCheckRoom = true;
        this.logger.debug('Room client count retrieved successfully', {
          roomName,
          clientCount,
        });
      } else {
        this.logger.warn('Socket.IO adapter not available, room count unreliable', {
          roomName,
        });
      }
    } catch (error) {
      this.logger.warn('Error accessing room, room count unreliable', {
        roomName,
        error: error instanceof Error ? error.message : String(error),
      });
    }

    return { clientCount, canCheckRoom };
  }

  @OnEvent(CONVERSATION_EVENT_TYPES.CREATED)
  async handleConversationCreated(event: EventEnvelope<ConversationCreatedPayload>): Promise<void> {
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

      const server: Server = this.conversationsGateway.server;
      if (!server) {
        this.logger.warn('Socket.IO server not available', {
          conversationId: event.payload.conversationId,
        });
        return;
      }

      const conversationEvent = {
        conversation: {
          id: conversation.id,
          claimId: conversation.claimId,
          status: conversation.status,
        },
      };

      await this.socketChatService.broadcastToRoom(
        server,
        event.payload.conversationId,
        'conversation_created',
        conversationEvent,
      );

      this.logger.debug('Conversation created event broadcasted via Socket.IO', {
        conversationId: event.payload.conversationId,
      });
    } catch (error) {
      this.logger.error('Failed to handle conversation created event', {
        conversationId: event.payload.conversationId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
}
