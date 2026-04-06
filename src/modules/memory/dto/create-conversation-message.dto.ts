import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsEnum, IsOptional, IsNumber } from 'class-validator';

export class CreateConversationMessageDto {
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
  @IsNumber()
  @IsOptional()
  timestampMs?: number;
}
