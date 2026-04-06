import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiHeader,
  ApiParam,
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiUnauthorizedResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { TenantGuard } from '@shared/guards/tenant.guard';
import { KeycloakAuthGuard } from '@shared/guards/keycloak-auth.guard';
import { ConversationsService } from './conversations.service';
import {
  CreateConversationDto,
  ConversationDto,
  CreateConversationMessageDto,
  ConversationMessageDto,
  ActiveChatDto,
  ChatMessagesDto,
  UpdateConversationStatusDto,
} from './dto';
import { CurrentTenant, RequestContext } from '@shared/decorators';
import type { TenantRecord } from '@modules/tenant/types/tenant.types';

@ApiTags('conversations')
@Controller('conversations')
@UseGuards(TenantGuard)
@ApiHeader({
  name: 'X-Tenant-Id',
  description: 'Tenant identifier (slug)',
  required: true,
  example: 'test-tenant',
})
export class ConversationsController {
  constructor(private readonly conversationsService: ConversationsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseGuards(KeycloakAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Create a new conversation',
    description: 'Creates a new conversation session. Requires authentication.',
  })
  @ApiResponse({
    status: 201,
    description: 'Conversation created successfully',
    type: ConversationDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid input data or claim not found' })
  @ApiUnauthorizedResponse({
    description: 'Tenant not found or inactive, or authentication required',
  })
  async createConversation(
    @Body() dto: CreateConversationDto,
    @CurrentTenant() tenant: TenantRecord,
    @RequestContext() context: RequestContext,
  ): Promise<ConversationDto> {
    return this.conversationsService.createConversation(tenant.slug, dto, context);
  }

  @Get('active')
  @ApiOperation({
    summary: 'Get all active chats',
    description: 'Retrieves all active chat sessions from Redis. No authentication required.',
  })
  @ApiResponse({
    status: 200,
    description: 'Active chats retrieved successfully',
    type: [ActiveChatDto],
  })
  async getActiveChats(
    @CurrentTenant() tenant: TenantRecord,
    @RequestContext() context: RequestContext,
  ): Promise<ActiveChatDto[]> {
    return this.conversationsService.getActiveChats(tenant.slug, context.userId);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Get conversation by ID',
    description: 'Retrieves a conversation by its UUID.',
  })
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
    description: 'Conversation UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({
    status: 200,
    description: 'Conversation retrieved successfully',
    type: ConversationDto,
  })
  @ApiNotFoundResponse({ description: 'Conversation not found' })
  @ApiUnauthorizedResponse({
    description: 'Tenant not found or inactive',
  })
  async getConversation(
    @Param('id') id: string,
    @CurrentTenant() tenant: TenantRecord,
  ): Promise<ConversationDto> {
    const conversation = await this.conversationsService.getConversation(tenant.slug, id);

    if (!conversation) {
      throw new NotFoundException(`Conversation with ID '${id}' not found`);
    }

    return conversation;
  }

  @Post(':id/messages')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a message in a conversation',
    description: 'Adds a new message to an existing conversation.',
  })
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
    description: 'Conversation UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({
    status: 201,
    description: 'Message created successfully',
    type: ConversationMessageDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid input data' })
  @ApiNotFoundResponse({ description: 'Conversation not found' })
  @ApiUnauthorizedResponse({
    description: 'Tenant not found or inactive',
  })
  async createMessage(
    @Param('id') conversationId: string,
    @Body() dto: CreateConversationMessageDto,
    @CurrentTenant() tenant: TenantRecord,
    @RequestContext() context: RequestContext,
  ): Promise<ConversationMessageDto> {
    return this.conversationsService.createMessage(tenant.slug, conversationId, dto, context);
  }

  @Get(':id/messages')
  @ApiOperation({
    summary: 'Get messages for a specific active chat',
    description:
      'Retrieves all messages for a specific active chat session from Redis. No authentication required.',
  })
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
    description: 'Chat ID (conversation UUID) - Format: 8-4-4-4-12 hexadecimal characters',
    example: '674f2520-d3d2-4d34-ae0a-0f3bed425a92',
  })
  @ApiResponse({
    status: 200,
    description: 'Chat messages retrieved successfully',
    type: ChatMessagesDto,
  })
  @ApiNotFoundResponse({ description: 'Chat not found' })
  async getChatMessages(
    @Param('id') chatId: string,
    @CurrentTenant() tenant: TenantRecord,
    @RequestContext() context: RequestContext,
  ): Promise<ChatMessagesDto> {
    return this.conversationsService.getChatMessages(tenant.slug, chatId, context.userId);
  }

  @Patch(':id/status')
  @HttpCode(HttpStatus.OK)
  @UseGuards(KeycloakAuthGuard)
  @ApiBearerAuth('JWT-auth')
  @ApiOperation({
    summary: 'Update conversation status',
    description: 'Updates the status of a conversation. Requires authentication.',
  })
  @ApiParam({
    name: 'id',
    type: String,
    format: 'uuid',
    description: 'Conversation UUID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @ApiResponse({
    status: 200,
    description: 'Conversation status updated successfully',
    type: ConversationDto,
  })
  @ApiBadRequestResponse({ description: 'Invalid input data' })
  @ApiNotFoundResponse({ description: 'Conversation not found' })
  @ApiUnauthorizedResponse({
    description: 'Tenant not found or inactive, or authentication required',
  })
  async updateStatus(
    @Param('id') conversationId: string,
    @Body() dto: UpdateConversationStatusDto,
    @CurrentTenant() tenant: TenantRecord,
    @RequestContext() context: RequestContext,
  ): Promise<ConversationDto> {
    return this.conversationsService.updateStatus(tenant.slug, conversationId, dto, context);
  }
}
