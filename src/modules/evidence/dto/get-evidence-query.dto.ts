import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsOptional, IsString } from 'class-validator';
import { EvidenceType } from './create-evidence.dto';

export class GetEvidenceQueryDto {
  @ApiPropertyOptional({
    example: 1,
    description: 'Filter by claim item ID',
  })
  @IsOptional()
  @IsNumber()
  claimItemId?: number;

  @ApiPropertyOptional({
    enum: EvidenceType,
    description: 'Filter by evidence type',
  })
  @IsOptional()
  @IsEnum(EvidenceType)
  evidenceType?: EvidenceType;

  @ApiPropertyOptional({
    enum: ['pending', 'approved', 'rejected', 'manual_review', 'error'],
    description: 'Filter by audit status',
  })
  @IsOptional()
  @IsString()
  auditStatus?: string;
}
