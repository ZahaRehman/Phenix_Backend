import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * User Response DTO
 *
 * Data transfer object for user responses (excludes sensitive data like password hash).
 */
export class UserResponseDto {
  @ApiProperty({ example: '123e4567-e89b-12d3-a456-426614174000' })
  id: string;

  @ApiProperty({ example: 'user@example.com' })
  email: string;

  @ApiPropertyOptional({ example: { firstName: 'John', lastName: 'Doe' } })
  metadata?: Record<string, any>;

  @ApiPropertyOptional({
    example: ['user'],
    description: 'User roles array',
    type: [String],
  })
  roles?: string[];

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  createdAt: Date;

  @ApiProperty({ example: '2024-01-01T00:00:00.000Z' })
  updatedAt: Date;
}
