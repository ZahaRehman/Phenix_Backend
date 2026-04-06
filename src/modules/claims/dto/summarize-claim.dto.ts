import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class SummarizeEventDto {
  @ApiProperty({
    example: 'evidence_upload',
    enum: ['evidence_upload', 'evidence_analysis_result', 'other'],
  })
  @IsString()
  @IsNotEmpty()
  type: string;

  @ApiPropertyOptional({ example: 'necklace_photo.jpg' })
  @IsString()
  @IsOptional()
  file_name?: string;

  @ApiPropertyOptional({ example: 'image/jpeg' })
  @IsString()
  @IsOptional()
  file_type?: string;

  @ApiPropertyOptional({ example: '2025-11-17T09:32:00Z' })
  @IsString()
  @IsOptional()
  uploaded_at?: string;

  @ApiPropertyOptional({ example: 'Photo of claimant wearing the gold necklace.' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({
    example: 'Invoice confirms purchase of 22 carat gold necklace for USD 1,500.',
  })
  @IsString()
  @IsOptional()
  findings?: string;

  @ApiPropertyOptional({ example: 'mantra_invoice.pdf' })
  @IsString()
  @IsOptional()
  source_file?: string;
}

export class SummarizeClaimDto {
  @ApiProperty({
    example: 'PHX-2024-001',
    description: 'Claim ID to summarize',
  })
  @IsString()
  @IsNotEmpty()
  claimId: string;

  @ApiPropertyOptional({
    example: '674f2520-d3d2-4d34-ae0a-0f3bed425a92',
    description:
      'Optional conversation ID to summarize. If not provided, the most recent conversation will be used.',
  })
  @IsString()
  @IsOptional()
  conversationId?: string;
}

export class SummarizeClaimResponseDto {
  @ApiProperty({
    example: '1. Claim overview\nA gold necklace was reported stolen...',
    description: 'Human-readable summary of the claim session',
  })
  summary: string;

  @ApiPropertyOptional({ example: 'gemini-2.5-flash-lite' })
  model?: string;

  @ApiPropertyOptional()
  usage?: Record<string, any>;
}
