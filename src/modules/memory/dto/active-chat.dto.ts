import { ApiProperty } from '@nestjs/swagger';

export class ChatMessageDto {
  @ApiProperty({
    description: 'Message sender',
    example: 'user',
    enum: ['user', 'ai'],
  })
  sender: 'user' | 'ai';

  @ApiProperty({
    description: 'Message content',
    example: 'Hello, I need help with my claim',
  })
  message: string;

  @ApiProperty({
    description: 'Message timestamp in milliseconds',
    example: 1704067200000,
  })
  timestamp: number;
}

export class ActiveChatDto {
  @ApiProperty({
    description: 'Chat ID (conversation ID)',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  chatId: string;

  @ApiProperty({
    description: 'User ID',
    example: 'user-123',
  })
  userId: string;

  @ApiProperty({
    description: 'Last message timestamp in milliseconds',
    example: 1704067200000,
  })
  lastMessageAt: number;

  @ApiProperty({
    description: 'Chat status',
    example: 'active',
    enum: ['active', 'ended'],
  })
  status: 'active' | 'ended';
}

export class ChatMessagesDto {
  @ApiProperty({
    description: 'Chat ID (conversation ID)',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  chatId: string;

  @ApiProperty({
    description: 'Chat messages',
    type: [ChatMessageDto],
  })
  messages: ChatMessageDto[];
}
