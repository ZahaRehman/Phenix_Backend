import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { EvidenceType } from './create-evidence.dto';

export class EvidenceDto {
  @ApiProperty({
    example: 1,
    description: 'Unique identifier for the evidence record',
  })
  id: number;

  @ApiProperty({
    example: 1,
    description: 'ID of the claim item this evidence belongs to',
  })
  claimItemId: number;

  @ApiProperty({
    enum: EvidenceType,
    example: EvidenceType.PHOTO,
    description: 'Type of evidence',
  })
  evidenceType: EvidenceType | null;

  @ApiPropertyOptional({
    example: 'claims/PHX-2024-001/items/1/evidence/photo-123.jpg',
    description: 'File path in GCS bucket',
  })
  filePath: string | null;

  @ApiPropertyOptional({
    example: 'gs://phenix-evidence/claims/PHX-2024-001/items/1/evidence/photo-123.jpg',
    description: 'Permanent GCS URL',
  })
  gcsUrl: string | null;

  @ApiPropertyOptional({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'Vertex AI document ID if indexed',
  })
  vertexAiDocId: string | null;

  @ApiProperty({
    enum: ['pending', 'approved', 'rejected', 'manual_review', 'error'],
    example: 'pending',
    description: 'Current audit status of the evidence',
  })
  auditStatus: string;

  @ApiPropertyOptional({
    type: 'object',
    description: 'Detailed audit results',
  })
  auditResult: any | null;

  @ApiPropertyOptional({
    type: 'object',
    description: 'Additional metadata',
    example: { notes: 'Front view of damaged item' },
  })
  metadata: any;

  @ApiPropertyOptional({
    example: '2024-01-15T10:00:00Z',
    description: 'Timestamp when audit was performed',
  })
  auditTimestamp: Date | null;

  @ApiPropertyOptional({
    example: 'https://storage.googleapis.com/...',
    description: 'Temporary signed URL for accessing the file (expires in 1 hour)',
  })
  signedUrl: string | null;

  @ApiPropertyOptional({
    example: '2024-01-15T11:00:00Z',
    description: 'Timestamp when signed URL expires',
  })
  signedUrlExpiresAt: Date | null;

  @ApiProperty({
    example: '2024-01-15T10:00:00Z',
    description: 'Timestamp when evidence was created',
  })
  createdAt: Date;
}
