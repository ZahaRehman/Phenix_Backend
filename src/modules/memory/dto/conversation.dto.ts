import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * DTO for conversation response
 */
export class ConversationDto {
  @ApiProperty({
    description: 'Conversation ID',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  id: string;

  @ApiPropertyOptional({
    description: 'Claim ID if conversation is related to a claim',
    example: 'PHX-2024-001',
  })
  claimId?: string | null;

  @ApiPropertyOptional({
    description: 'ElevenLabs conversation ID',
    example: 'conv_abc123',
  })
  elevenlabsConversationId?: string | null;

  @ApiPropertyOptional({
    description: 'User name',
    example: 'John Doe',
  })
  userName?: string | null;

  @ApiPropertyOptional({
    description: 'Agent ID',
    example: 'agent_voice_01',
  })
  agentId?: string | null;

  @ApiProperty({
    description: 'Conversation status',
    example: 'active',
    enum: ['active', 'completed', 'abandoned'],
  })
  status: string;

  @ApiProperty({
    description: 'Conversation start time',
    example: '2024-01-01T00:00:00.000Z',
  })
  startedAt: Date;

  @ApiPropertyOptional({
    description: 'Conversation end time',
    example: '2024-01-01T01:00:00.000Z',
  })
  endedAt?: Date | null;

  @ApiPropertyOptional({
    description: 'Device ID',
    example: 'device_123',
  })
  deviceId?: string | null;

  @ApiPropertyOptional({
    description: 'Conversation summary',
    example: 'User started a conversation about their claim',
  })
  summary?: string | null;
}
