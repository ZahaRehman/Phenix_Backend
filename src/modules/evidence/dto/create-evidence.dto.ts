import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsNumber,
  IsOptional,
  IsObject,
  IsString,
  IsNotEmpty,
  ValidateIf,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

export enum EvidenceType {
  PHOTO = 'photo',
  DOCUMENT = 'document',
  VIDEO = 'video',
  RECEIPT = 'receipt',
  APPRAISAL = 'appraisal',
}

export class CreateEvidenceDto {
  @ApiProperty({
    example: 'PHX-2024-001',
    description: 'Claim ID that the claim item belongs to',
  })
  @IsString()
  @IsNotEmpty()
  claimId: string;

  @ApiProperty({
    example: 1,
    description: 'ID of the claim item this evidence belongs to',
  })
  @Type(() => Number)
  @IsNumber()
  claimItemId: number;

  @ApiProperty({
    enum: EvidenceType,
    example: EvidenceType.PHOTO,
    description: 'Type of evidence being uploaded',
  })
  @IsEnum(EvidenceType)
  evidenceType: EvidenceType;

  @ApiPropertyOptional({
    type: 'object',
    description:
      'Additional metadata about the evidence (can be sent as JSON string in multipart/form-data)',
    example: { notes: 'Front view of damaged item' },
  })
  @IsOptional()
  @ValidateIf((o: CreateEvidenceDto) => o.metadata !== undefined)
  @Transform(({ value }: { value?: string | Record<string, any> }) => {
    if (!value) return undefined;
    if (typeof value === 'object') return value;
    if (typeof value === 'string') {
      try {
        return JSON.parse(value);
      } catch {
        return value;
      }
    }
    return value;
  })
  @IsObject({ message: 'Metadata must be a valid JSON object' })
  metadata?: Record<string, any>;
}
