import { Injectable, NotFoundException, BadRequestException, Logger, Inject } from '@nestjs/common';
import {
  ConversationsPrismaRepository,
  ConversationRecord,
  ConversationMessageRecord,
} from './repositories/conversations.prisma.repository';
import { IConversationsService } from './conversations.interface';
import {
  CreateConversationDto,
  ConversationDto,
  CreateConversationMessageDto,
  ConversationMessageDto,
  ActiveChatDto,
  ChatMessagesDto,
  UpdateConversationStatusDto,
} from './dto';
import { RequestContext } from '@shared/decorators/request-context.decorator';
import { EventBusService } from '@shared/events/event-bus.service';
import { AuditLogService } from '@shared/audit/audit-log.service';
import { TenantsRepository } from '@modules/tenant/repositories/tenants.repository';
import { IClaimsService } from '@modules/claims/claims.interface';
import {
  CONVERSATION_EVENT_TYPES,
  ConversationCreatedPayload,
  ConversationMessageCreatedPayload,
} from './events/conversation-events';
import { RedisChatIndexService } from './services/redis-chat-index.service';

@Injectable()
export class ConversationsService implements IConversationsService {
  private readonly logger = new Logger(ConversationsService.name);

  constructor(
    private readonly repository: ConversationsPrismaRepository,
    private readonly eventBus: EventBusService,
    private readonly auditLog: AuditLogService,
    private readonly tenantsRepository: TenantsRepository,
    @Inject('IClaimsService')
    private readonly claimsService: IClaimsService,
    private readonly redisChatIndex: RedisChatIndexService,
  ) {}

  async createConversation(
    tenantSlug: string,
    dto: CreateConversationDto,
    context: RequestContext,
  ): Promise<ConversationDto> {
    this.logger.debug('Creating conversation', {
      tenantSlug,
      correlationId: context.correlationId,
    });

    const tenant = await this.tenantsRepository.findBySlug(tenantSlug);
    if (!tenant) {
      throw new NotFoundException(`Tenant with slug ${tenantSlug} not found`);
    }

    if (dto.claimId) {
      const claim = await this.claimsService.getClaim(tenantSlug, dto.claimId);
      if (!claim) {
        throw new BadRequestException(`Claim with ID '${dto.claimId}' not found`);
      }

      // Check if any conversation already exists for this claimId (regardless of status)
      const existingConversations = await this.repository.listByClaimId(tenantSlug, dto.claimId);

      if (existingConversations.length > 0) {
        const existingConversation = existingConversations[existingConversations.length - 1];
        return this.toDto(existingConversation);
      }
    }

    let conversation: ConversationRecord;
    try {
      conversation = await this.repository.create(tenantSlug, {
        claimId: dto.claimId ?? null,
        elevenlabsConversationId: dto.elevenlabsConversationId ?? null,
        userName: dto.userName ?? null,
        agentId: dto.agentId ?? null,
        status: 'active',
        deviceId: dto.deviceId ?? null,
        summary: dto.summary ?? null,
      });
    } catch (error: any) {
      if (
        error?.code === '23503' ||
        (error instanceof Error && error.message.includes('violates foreign key constraint'))
      ) {
        this.logger.error('Foreign key constraint violation', {
          error: error.message || String(error),
          errorCode: error?.code,
          claimId: dto.claimId,
          tenantSlug,
          correlationId: context.correlationId,
        });
        if (dto.claimId) {
          throw new BadRequestException(`Claim with ID '${dto.claimId}' not found`);
        }
        throw new BadRequestException('Invalid reference: related resource does not exist');
      }
      throw error;
    }

    await this.auditLog.log({
      tenantId: tenant.id,
      userId: context.userId,
      action: 'conversation.created',
      resourceType: 'conversation',
      resourceId: conversation.id,
      changes: { conversation },
      ipAddress: context.ipAddress,
      correlationId: context.correlationId,
    });

    await this.eventBus.emitEvent<ConversationCreatedPayload>(
      CONVERSATION_EVENT_TYPES.CREATED,
      'memory',
      {
        conversationId: conversation.id,
        claimId: conversation.claimId,
        agentId: conversation.agentId,
        status: conversation.status,
        deviceId: conversation.deviceId,
      },
      tenant.id,
      context.userId ? { id: context.userId, role: 'user' } : undefined,
      { correlationId: context.correlationId },
    );

    this.logger.log('Conversation created successfully', {
      conversationId: conversation.id,
      tenantSlug,
      correlationId: context.correlationId,
    });

    return this.toDto(conversation);
  }

  async getConversation(tenantSlug: string, id: string): Promise<ConversationDto | null> {
    const conversation = await this.repository.findById(tenantSlug, id);
    if (!conversation) {
      return null;
    }
    return this.toDto(conversation);
  }

  async createMessage(
    tenantSlug: string,
    conversationId: string,
    dto: CreateConversationMessageDto,
    context: RequestContext,
  ): Promise<ConversationMessageDto> {
    this.logger.debug('Creating conversation message', {
      tenantSlug,
      conversationId,
      correlationId: context.correlationId,
    });

    const tenant = await this.tenantsRepository.findBySlug(tenantSlug);
    if (!tenant) {
      throw new NotFoundException(`Tenant with slug ${tenantSlug} not found`);
    }

    const conversation = await this.repository.findById(tenantSlug, conversationId);
    if (!conversation) {
      throw new NotFoundException(`Conversation with ID ${conversationId} not found`);
    }

    let message: ConversationMessageRecord;
    try {
      message = await this.repository.createMessage(tenantSlug, {
        conversationId,
        messageType: dto.messageType,
        content: dto.content,
        timestampMs: dto.timestampMs ?? null,
      });
    } catch (error: any) {
      if (
        error?.code === '23503' ||
        (error instanceof Error && error.message.includes('violates foreign key constraint'))
      ) {
        this.logger.error('Foreign key constraint violation', {
          error: error.message || String(error),
          errorCode: error?.code,
          conversationId,
          tenantSlug,
          correlationId: context.correlationId,
        });
        throw new BadRequestException(`Conversation with ID ${conversationId} not found`);
      }
      throw error;
    }

    await this.auditLog.log({
      tenantId: tenant.id,
      userId: context.userId,
      action: 'conversation.message.created',
      resourceType: 'conversation_message',
      resourceId: message.id,
      changes: { message },
      ipAddress: context.ipAddress,
      correlationId: context.correlationId,
    });

    this.logger.log('Emitting message created event', {
      messageId: message.id,
      conversationId: message.conversationId,
      eventType: CONVERSATION_EVENT_TYPES.MESSAGE_CREATED,
      tenantId: tenant.id,
    });

    await this.eventBus.emitEvent<ConversationMessageCreatedPayload>(
      CONVERSATION_EVENT_TYPES.MESSAGE_CREATED,
      'memory',
      {
        messageId: message.id,
        conversationId: message.conversationId,
        messageType: message.messageType,
      },
      tenant.id,
      context.userId ? { id: context.userId, role: 'user' } : undefined,
      { correlationId: context.correlationId },
    );

    this.logger.log('Conversation message created successfully', {
      messageId: message.id,
      conversationId,
      tenantSlug,
      correlationId: context.correlationId,
    });

    return this.messageToDto(message);
  }

  async updateStatus(
    tenantSlug: string,
    conversationId: string,
    dto: UpdateConversationStatusDto,
    context: RequestContext,
  ): Promise<ConversationDto> {
    this.logger.debug('Updating conversation status', {
      tenantSlug,
      conversationId,
      newStatus: dto.status,
      correlationId: context.correlationId,
    });

    const tenant = await this.tenantsRepository.findBySlug(tenantSlug);
    if (!tenant) {
      throw new NotFoundException(`Tenant with slug ${tenantSlug} not found`);
    }

    const existingConversation = await this.repository.findById(tenantSlug, conversationId);
    if (!existingConversation) {
      throw new NotFoundException(`Conversation with ID ${conversationId} not found`);
    }

    // If status is being changed to completed or abandoned, set endedAt
    const endedAt =
      dto.status === 'completed' || dto.status === 'abandoned'
        ? (existingConversation.endedAt ?? new Date())
        : existingConversation.endedAt;

    let updatedConversation: ConversationRecord;
    try {
      updatedConversation = await this.repository.update(tenantSlug, conversationId, {
        status: dto.status,
        endedAt,
      });
    } catch (error: any) {
      this.logger.error('Failed to update conversation status', {
        error: error.message || String(error),
        conversationId,
        tenantSlug,
        correlationId: context.correlationId,
      });
      throw new BadRequestException(
        `Failed to update conversation status: ${error.message || 'Unknown error'}`,
      );
    }

    await this.auditLog.log({
      tenantId: tenant.id,
      userId: context.userId,
      action: 'conversation.status.updated',
      resourceType: 'conversation',
      resourceId: conversationId,
      changes: {
        oldStatus: existingConversation.status,
        newStatus: dto.status,
      },
      ipAddress: context.ipAddress,
      correlationId: context.correlationId,
    });

    this.logger.log('Conversation status updated successfully', {
      conversationId,
      oldStatus: existingConversation.status,
      newStatus: dto.status,
      tenantSlug,
      correlationId: context.correlationId,
    });

    return this.toDto(updatedConversation);
  }

  private toDto(conversation: ConversationRecord): ConversationDto {
    return {
      id: conversation.id,
      claimId: conversation.claimId,
      elevenlabsConversationId: conversation.elevenlabsConversationId,
      userName: conversation.userName,
      agentId: conversation.agentId,
      status: conversation.status,
      startedAt: conversation.startedAt,
      endedAt: conversation.endedAt,
      deviceId: conversation.deviceId,
      summary: conversation.summary,
    };
  }

  private messageToDto(message: ConversationMessageRecord): ConversationMessageDto {
    return {
      id: message.id,
      conversationId: message.conversationId,
      messageType: message.messageType,
      content: message.content,
      timestampMs: message.timestampMs,
      createdAt: message.createdAt,
    };
  }

  async getActiveChats(tenantSlug: string, userId?: string): Promise<ActiveChatDto[]> {
    this.logger.debug('Getting active chats', {
      tenantSlug,
      userId,
    });

    try {
      const allActiveChats = await this.redisChatIndex.getActiveChatMetadata();

      const chats = userId
        ? allActiveChats.filter((chat) => chat.userId === userId)
        : allActiveChats;

      return chats.map((chat) => ({
        chatId: chat.chatId,
        userId: chat.userId,
        lastMessageAt: chat.lastMessageAt,
        status: chat.status,
      }));
    } catch (error) {
      this.logger.error('Failed to get active chats', {
        tenantSlug,
        userId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async getActiveChatsForUser(tenantSlug: string, userId: string): Promise<ActiveChatDto[]> {
    return this.getActiveChats(tenantSlug, userId);
  }

  async getChatMessages(
    tenantSlug: string,
    chatId: string,
    userId?: string,
  ): Promise<ChatMessagesDto> {
    this.logger.debug('Getting chat messages', {
      tenantSlug,
      chatId,
      userId,
    });

    try {
      const chatVisualization = await this.redisChatIndex.getChatVisualization(chatId);

      if (!chatVisualization.metadata) {
        throw new NotFoundException(`Chat with ID '${chatId}' not found`);
      }

      if (userId && chatVisualization.metadata.userId !== userId) {
        throw new NotFoundException(`Chat with ID '${chatId}' not found`);
      }

      return {
        chatId,
        messages: chatVisualization.messages.map((msg) => ({
          sender: msg.sender,
          message: msg.message,
          timestamp: msg.timestamp,
        })),
      };
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      this.logger.error('Failed to get chat messages', {
        tenantSlug,
        chatId,
        userId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }
}
