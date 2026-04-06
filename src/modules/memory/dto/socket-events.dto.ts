import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsEnum, IsOptional, IsUUID } from 'class-validator';

export class SocketMessageDto {
  @ApiProperty({
    description: 'Message ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  id: string;

  @ApiProperty({
    description: 'Message type',
    example: 'user',
    enum: ['user', 'assistant', 'admin_guidance', 'system'],
  })
  messageType: 'user' | 'assistant' | 'admin_guidance' | 'system';

  @ApiProperty({
    description: 'Message content',
    example: 'Hello, I need help with my claim',
  })
  content: string;

  @ApiPropertyOptional({
    description: 'Timestamp in milliseconds',
    example: 1704067200000,
  })
  timestampMs?: number | null;

  @ApiProperty({
    description: 'Creation timestamp',
    example: '2024-01-01T00:00:00.000Z',
  })
  createdAt: Date;
}

export class SocketConversationDto {
  @ApiProperty({
    description: 'Conversation ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  id: string;

  @ApiPropertyOptional({
    description: 'Claim ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  claimId?: string | null;

  @ApiProperty({
    description: 'Conversation status',
    example: 'active',
    enum: ['active', 'completed', 'abandoned'],
  })
  status: string;
}

export class JoinConversationDto {
  @ApiProperty({
    description: 'Conversation ID to join',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  @IsNotEmpty()
  conversationId: string;
}

export class SendMessageDto {
  @ApiProperty({
    description: 'Conversation ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsUUID()
  @IsNotEmpty()
  conversationId: string;

  @ApiProperty({
    description: 'Message type',
    example: 'user',
    enum: ['user', 'assistant', 'admin_guidance', 'system'],
  })
  @IsEnum(['user', 'assistant', 'admin_guidance', 'system'])
  @IsNotEmpty()
  messageType: 'user' | 'assistant' | 'admin_guidance' | 'system';

  @ApiProperty({
    description: 'Message content',
    example: 'Hello, I need help with my claim',
  })
  @IsString()
  @IsNotEmpty()
  content: string;

  @ApiPropertyOptional({
    description: 'Timestamp in milliseconds',
    example: 1704067200000,
  })
  @IsOptional()
  timestampMs?: number;
}

export class MessageReceivedEventDto {
  @ApiProperty({
    description: 'Conversation ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  conversationId: string;

  @ApiProperty({
    description: 'Message data',
    type: SocketMessageDto,
  })
  message: SocketMessageDto;
}

export class ConversationCreatedEventDto {
  @ApiProperty({
    description: 'Conversation data',
    type: SocketConversationDto,
  })
  conversation: SocketConversationDto;
}

export class ConversationUpdatedEventDto {
  @ApiProperty({
    description: 'Conversation ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  conversationId: string;

  @ApiProperty({
    description: 'Updated conversation data',
    type: SocketConversationDto,
  })
  conversation: SocketConversationDto;
}

export class SocketErrorEventDto {
  @ApiProperty({
    description: 'Error code',
    example: 'INVALID_CONVERSATION',
  })
  code: string;

  @ApiProperty({
    description: 'Error message',
    example: 'Conversation not found',
  })
  message: string;
}
