import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsNotEmpty, IsObject, IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateItemEvaluationDto {
  @ApiProperty({
    example: 107,
    description: 'ID of the claim item to evaluate',
  })
  @IsNumber()
  @IsNotEmpty()
  @Type(() => Number)
  claimItemId: number;

  @ApiProperty({
    type: 'object',
    description: 'Full evaluation criteria from AI analysis response',
    example: {
      evidence_type: 'product_photo',
      relevance: { is_relevant_to_claim: true },
      ownership_assessment: { status: 'rejected' },
      valuation_assessment: { status: 'rejected' },
    },
  })
  @IsObject()
  @IsNotEmpty()
  evaluationCriteria: Record<string, any>;

  @ApiPropertyOptional({
    example: 'agent_evaluation_01',
    description: 'ID of the evaluator (agent ID)',
  })
  @IsString()
  @IsOptional()
  evaluatorId?: string;

  @ApiPropertyOptional({
    example: 'Evaluation completed by AI agent',
    description: 'Additional notes about the evaluation',
  })
  @IsString()
  @IsOptional()
  notes?: string;
}
