import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsInt, Min, Max, IsString, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';

export class GetClaimsQueryDto {
  @ApiPropertyOptional({
    example: 1,
    description: 'Page number (1-indexed)',
    minimum: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    example: 20,
    description: 'Number of items per page',
    minimum: 1,
    maximum: 100,
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({
    example: 'ongoing',
    description: 'Filter by claim status',
    enum: ['ongoing', 'approved', 'rejected', 'pending', 'closed'],
  })
  @IsOptional()
  @IsString()
  @IsEnum(['ongoing', 'approved', 'rejected', 'pending', 'closed'])
  status?: string;

  @ApiPropertyOptional({
    example: 'PHX-2024',
    description: 'Filter by claim ID pattern (partial match)',
  })
  @IsOptional()
  @IsString()
  claimId?: string;

  @ApiPropertyOptional({
    example: 'ABC Insurance',
    description: 'Filter by insurer name (partial match)',
  })
  @IsOptional()
  @IsString()
  insurerName?: string;

  @ApiPropertyOptional({
    example: 'createdAt',
    description: 'Field to sort by',
    enum: ['createdAt', 'updatedAt', 'claimId', 'status', 'insurerName'],
    default: 'createdAt',
  })
  @IsOptional()
  @IsString()
  @IsEnum(['createdAt', 'updatedAt', 'claimId', 'status', 'insurerName'])
  sortBy?: string = 'createdAt';

  @ApiPropertyOptional({
    example: 'desc',
    description: 'Sort order',
    enum: ['asc', 'desc'],
    default: 'desc',
  })
  @IsOptional()
  @IsString()
  @IsEnum(['asc', 'desc'])
  sortOrder?: 'asc' | 'desc' = 'desc';
}
