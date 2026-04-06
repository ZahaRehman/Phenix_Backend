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

export interface IConversationsService {
  createConversation(
    tenantSlug: string,
    dto: CreateConversationDto,
    context: RequestContext,
  ): Promise<ConversationDto>;

  getConversation(tenantSlug: string, id: string): Promise<ConversationDto | null>;

  createMessage(
    tenantSlug: string,
    conversationId: string,
    dto: CreateConversationMessageDto,
    context: RequestContext,
  ): Promise<ConversationMessageDto>;

  updateStatus(
    tenantSlug: string,
    conversationId: string,
    dto: UpdateConversationStatusDto,
    context: RequestContext,
  ): Promise<ConversationDto>;

  getActiveChats(tenantSlug: string, userId?: string): Promise<ActiveChatDto[]>;
  getActiveChatsForUser(tenantSlug: string, userId: string): Promise<ActiveChatDto[]>;

  getChatMessages(tenantSlug: string, chatId: string, userId?: string): Promise<ChatMessagesDto>;
}
