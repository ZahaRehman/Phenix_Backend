import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ConversationMessageDto {
  @ApiProperty({
    description: 'Message ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  id: string;

  @ApiProperty({
    description: 'Conversation ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  conversationId: string;

  @ApiProperty({
    description: 'Message type',
    example: 'user',
    enum: ['user', 'assistant', 'admin_guidance', 'system'],
  })
  messageType: string;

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
