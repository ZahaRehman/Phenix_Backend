import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';

/**
 * DTO for creating a new conversation
 */
export class CreateConversationDto {
  @ApiPropertyOptional({
    description: 'Claim ID if conversation is related to a claim',
    example: 'PHX-2024-001',
  })
  @IsString()
  @IsOptional()
  claimId?: string;

  @ApiPropertyOptional({
    description: 'ElevenLabs conversation ID',
    example: 'conv_abc123',
  })
  @IsString()
  @IsOptional()
  elevenlabsConversationId?: string;

  @ApiPropertyOptional({
    description: 'User name',
    example: 'John Doe',
  })
  @IsString()
  @IsOptional()
  userName?: string;

  @ApiPropertyOptional({
    description: 'Agent ID',
    example: 'agent_voice_01',
  })
  @IsString()
  @IsOptional()
  agentId?: string;

  @ApiPropertyOptional({
    description: 'Device ID',
    example: 'device_123',
  })
  @IsString()
  @IsOptional()
  deviceId?: string;

  @ApiPropertyOptional({
    description: 'Initial conversation summary',
    example: 'User started a conversation about their claim',
  })
  @IsString()
  @IsOptional()
  summary?: string;
}
