import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PeoplePresentDto {
  @ApiProperty({ example: 1, description: 'Number of people visible in the evidence' })
  count: number;

  @ApiPropertyOptional({
    example: true,
    description: 'Whether someone likely to be the claimant is visible',
  })
  is_likely_claimant_visible?: boolean;
}

export class DocumentDto {
  @ApiProperty({ example: true, description: 'Whether this is a document' })
  is_document: boolean;

  @ApiPropertyOptional({
    example: 'receipt',
    description: 'Type of document (receipt, invoice, appraisal, warranty, etc.)',
  })
  document_type?: string;

  @ApiPropertyOptional({
    example: 'Best Buy',
    description: 'Merchant or issuer name',
  })
  merchant_or_issuer?: string;

  @ApiPropertyOptional({
    example: '2024-01-15',
    description: 'Document date',
  })
  document_date?: string;

  @ApiPropertyOptional({
    example: 'USD',
    description: 'Currency code',
  })
  currency?: string;

  @ApiPropertyOptional({
    example: 1500.0,
    description: 'Total amount',
  })
  total_amount?: number;

  @ApiPropertyOptional({
    type: 'array',
    description: 'Line items from the document',
  })
  line_items?: Array<{
    description?: string;
    quantity?: number;
    price?: number;
  }>;
}

export class RelevanceDto {
  @ApiProperty({
    example: true,
    description: 'Whether the evidence is relevant to the claim',
  })
  is_relevant_to_claim: boolean;

  @ApiPropertyOptional({
    example: 'The receipt shows a gold necklace matching the claimed item',
    description: 'Reason for relevance assessment',
  })
  reason?: string;
}

export class OwnershipAssessmentDto {
  @ApiProperty({
    enum: ['accepted', 'manual_review', 'rejected', 'not_applicable'],
    example: 'accepted',
    description: 'Ownership proof status',
  })
  status: 'accepted' | 'manual_review' | 'rejected' | 'not_applicable';

  @ApiPropertyOptional({
    example: 'Clear photo shows claimant wearing the item',
    description: 'Reason for ownership assessment',
  })
  reason?: string;

  @ApiPropertyOptional({
    type: [String],
    example: ['photo_with_item'],
    description: 'List of missing evidence types needed',
  })
  missing?: string[];
}

export class ValuationAssessmentDto {
  @ApiProperty({
    enum: ['accepted', 'manual_review', 'rejected', 'not_applicable'],
    example: 'accepted',
    description: 'Valuation proof status',
  })
  status: 'accepted' | 'manual_review' | 'rejected' | 'not_applicable';

  @ApiPropertyOptional({
    example: 'Receipt shows clear price for the item',
    description: 'Reason for valuation assessment',
  })
  reason?: string;

  @ApiPropertyOptional({
    type: [String],
    example: ['appraisal_report'],
    description: 'List of missing evidence types needed',
  })
  missing?: string[];
}

export class AiSignalsDto {
  @ApiProperty({
    example: false,
    description: 'Whether the evidence is likely AI-generated or fake',
  })
  ai_or_fake_likely: boolean;

  @ApiPropertyOptional({
    type: [String],
    example: ['Reverse image search found matches on stock photo sites'],
    description: 'Reasons for authenticity concerns',
  })
  reasons?: string[];
}

export class ProductDto {
  @ApiPropertyOptional({ example: 'necklace' })
  name?: string;

  @ApiPropertyOptional({ example: 'gold' })
  material?: string;

  @ApiPropertyOptional({ example: '22 carat' })
  quality?: string;
}

export class AnalyzeEvidenceResponseDto {
  @ApiPropertyOptional({
    example: 'receipt',
    description:
      'Type of evidence (receipt, invoice, appraisal, warranty, ID, product photo, etc.)',
  })
  evidence_type?: string;

  @ApiPropertyOptional({
    example: 'Receipt for gold necklace purchase',
    description: 'Description of the evidence',
  })
  description?: string;

  @ApiPropertyOptional({
    type: [ProductDto],
    description: 'Products identified in the evidence',
  })
  products?: ProductDto[];

  @ApiPropertyOptional({ type: PeoplePresentDto })
  people_present?: PeoplePresentDto;

  @ApiPropertyOptional({ type: DocumentDto })
  document?: DocumentDto;

  @ApiProperty({ type: RelevanceDto })
  relevance: RelevanceDto;

  @ApiProperty({ type: OwnershipAssessmentDto })
  ownership_assessment: OwnershipAssessmentDto;

  @ApiProperty({ type: ValuationAssessmentDto })
  valuation_assessment: ValuationAssessmentDto;

  @ApiProperty({ type: AiSignalsDto })
  ai_signals: AiSignalsDto;
}
