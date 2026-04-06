import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsString, IsOptional, MaxLength } from 'class-validator';

export enum ClaimStatus {
  ONGOING = 'ongoing',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  PENDING = 'pending',
  CLOSED = 'closed',
}

export class UpdateClaimStatusDto {
  @ApiProperty({
    enum: ClaimStatus,
    example: ClaimStatus.APPROVED,
    description: 'New status for the claim',
  })
  @IsEnum(ClaimStatus, {
    message: 'Status must be one of: ongoing, approved, rejected, pending, closed',
  })
  status: ClaimStatus;

  @ApiPropertyOptional({
    example: 'All evidence reviewed and approved',
    description: 'Optional reason or notes for the status change',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000, {
    message: 'Reason must not exceed 1000 characters',
  })
  reason?: string;
}
