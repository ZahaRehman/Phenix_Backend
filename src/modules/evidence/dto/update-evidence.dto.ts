import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsObject, IsOptional, IsString } from 'class-validator';
import { EvidenceType } from './create-evidence.dto';

export class UpdateEvidenceDto {
  @ApiPropertyOptional({
    enum: EvidenceType,
    description: 'Type of evidence',
  })
  @IsOptional()
  @IsEnum(EvidenceType)
  evidenceType?: EvidenceType;

  @ApiPropertyOptional({
    enum: ['pending', 'approved', 'rejected', 'manual_review', 'error'],
    description: 'Audit status',
  })
  @IsOptional()
  @IsString()
  auditStatus?: string;

  @ApiPropertyOptional({
    type: 'object',
    description: 'Detailed audit results',
  })
  @IsOptional()
  @IsObject()
  auditResult?: Record<string, any>;

  @ApiPropertyOptional({
    type: 'object',
    description: 'Additional metadata',
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;
}
