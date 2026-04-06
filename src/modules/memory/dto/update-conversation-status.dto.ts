import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty } from 'class-validator';

/**
 * DTO for updating conversation status
 */
export class UpdateConversationStatusDto {
  @ApiProperty({
    description: 'New status for the conversation',
    enum: ['active', 'completed', 'abandoned'],
    example: 'completed',
  })
  @IsEnum(['active', 'completed', 'abandoned'], {
    message: 'Status must be one of: active, completed, abandoned',
  })
  @IsNotEmpty()
  status: 'active' | 'completed' | 'abandoned';
}
