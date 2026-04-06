import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ClaimDto, ClaimItemResponseDto } from './claim.dto';
import { EvidenceDto } from '@modules/evidence/dto/evidence.dto';

export class ValuationDto {
  @ApiProperty({
    example: 1,
    description: 'Unique identifier for the valuation',
  })
  id: number;

  @ApiProperty({
    example: 1,
    description: 'ID of the claim item this valuation belongs to',
  })
  claimItemId: number;

  @ApiPropertyOptional({
    example: 1299.99,
    description: 'Valuation amount',
  })
  amount: number | null;

  @ApiProperty({
    example: 'pending',
    enum: ['pending', 'approved', 'rejected'],
    description: 'Status of the valuation',
  })
  status: string;

  @ApiPropertyOptional({
    example: 'Valuation based on market research',
    description: 'Notes about the valuation',
  })
  notes: string | null;

  @ApiProperty({
    example: '2024-01-15T10:00:00Z',
    description: 'Timestamp when the valuation was created',
  })
  createdAt: Date;

  @ApiPropertyOptional({
    example: '2024-01-16T14:30:00Z',
    description: 'Timestamp when the valuation was last updated',
  })
  updatedAt: Date | null;
}

export class ItemEvaluationDto {
  @ApiProperty({
    example: 1,
    description: 'Unique identifier for the evaluation',
  })
  id: number;

  @ApiProperty({
    example: 1,
    description: 'ID of the claim item this evaluation belongs to',
  })
  claimItemId: number;

  @ApiProperty({
    example: 'pending',
    enum: ['pending', 'in_progress', 'approved', 'rejected', 'needs_review', 'escalated'],
    description: 'Current evaluation status',
  })
  evaluationStatus: string;

  @ApiPropertyOptional({
    example: 'Item approved based on evidence provided',
    description: 'Final evaluation result summary',
  })
  evaluationResult: string | null;

  @ApiPropertyOptional({
    type: 'object',
    description: 'JSONB criteria used for evaluation',
  })
  evaluationCriteria: any;

  @ApiPropertyOptional({
    example: 'agent_voice_01',
    description: 'ID of the evaluator (agent_id or user_id)',
  })
  evaluatorId: string | null;

  @ApiPropertyOptional({
    example: 'agent',
    enum: ['agent', 'user', 'system'],
    description: 'Type of evaluator',
  })
  evaluatorType: string | null;

  @ApiPropertyOptional({
    example: 0.95,
    description: 'Confidence score 0.00-1.00 for automated evaluations',
  })
  confidenceScore: number | null;

  @ApiPropertyOptional({
    example: 'Evidence provided matches item description and category requirements',
    description: 'Detailed reasoning for the evaluation decision',
  })
  reasoning: string | null;

  @ApiPropertyOptional({
    example: 'Additional review may be needed',
    description: 'Notes about the evaluation',
  })
  notes: string | null;

  @ApiPropertyOptional({
    type: 'object',
    description: 'Additional metadata',
  })
  metadata: any;

  @ApiProperty({
    example: '2024-01-15T10:00:00Z',
    description: 'Timestamp when the evaluation was created',
  })
  createdAt: Date;

  @ApiPropertyOptional({
    example: '2024-01-16T14:30:00Z',
    description: 'Timestamp when the evaluation was last updated',
  })
  updatedAt: Date | null;

  @ApiPropertyOptional({
    example: '2024-01-16T14:30:00Z',
    description: 'Timestamp when evaluation was completed',
  })
  evaluatedAt: Date | null;
}

export class ClaimItemDetailsDto extends ClaimItemResponseDto {
  @ApiProperty({
    type: [EvidenceDto],
    description: 'Evidence files associated with this claim item',
  })
  evidence: EvidenceDto[];

  @ApiProperty({
    type: [ValuationDto],
    description: 'Valuations associated with this claim item',
  })
  valuations: ValuationDto[];

  @ApiProperty({
    type: [ItemEvaluationDto],
    description: 'Evaluations associated with this claim item',
  })
  evaluations: ItemEvaluationDto[];
}

export class ConversationMessageDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'Unique identifier for the message',
  })
  id: string;

  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440001',
    description: 'ID of the conversation this message belongs to',
  })
  conversationId: string;

  @ApiProperty({
    example: 'user',
    enum: ['user', 'assistant', 'admin_guidance', 'system'],
    description: 'Type of message',
  })
  messageType: string;

  @ApiProperty({
    example: 'I need to file a claim for my damaged TV',
    description: 'Content of the message',
  })
  content: string;

  @ApiPropertyOptional({
    example: 1705315200000,
    description: 'Timestamp in milliseconds',
  })
  timestampMs: number | null;

  @ApiProperty({
    example: '2024-01-15T10:00:00Z',
    description: 'Timestamp when the message was created',
  })
  createdAt: Date;
}

export class ConversationDetailsDto {
  @ApiProperty({
    example: '550e8400-e29b-41d4-a716-446655440001',
    description: 'Unique identifier for the conversation',
  })
  id: string;

  @ApiPropertyOptional({
    example: 'PHX-2024-001',
    description: 'Claim ID associated with this conversation',
  })
  claimId: string | null;

  @ApiPropertyOptional({
    example: 'el_conv_001',
    description: 'ElevenLabs conversation ID',
  })
  elevenlabsConversationId: string | null;

  @ApiPropertyOptional({
    example: 'John Doe',
    description: 'Name of the user in the conversation',
  })
  userName: string | null;

  @ApiPropertyOptional({
    example: 'agent_voice_01',
    description: 'ID of the agent handling the conversation',
  })
  agentId: string | null;

  @ApiProperty({
    example: 'active',
    enum: ['active', 'completed', 'abandoned'],
    description: 'Status of the conversation',
  })
  status: string;

  @ApiPropertyOptional({
    example: 'User filed a claim for damaged electronics',
    description: 'Summary of the conversation',
  })
  summary: string | null;

  @ApiPropertyOptional({
    example: 'device_123',
    description: 'Device ID from which the conversation originated',
  })
  deviceId: string | null;

  @ApiProperty({
    example: '2024-01-15T10:00:00Z',
    description: 'Timestamp when the conversation started',
  })
  startedAt: Date;

  @ApiPropertyOptional({
    example: '2024-01-15T10:30:00Z',
    description: 'Timestamp when the conversation ended',
  })
  endedAt: Date | null;

  @ApiProperty({
    type: [ConversationMessageDto],
    description: 'All messages in this conversation',
  })
  messages: ConversationMessageDto[];
}

export class TimelineEntryDto {
  @ApiProperty({
    example: 1,
    description: 'Unique identifier for the timeline entry',
  })
  id: number;

  @ApiProperty({
    example: 'PHX-2024-001',
    description: 'Claim ID this timeline entry belongs to',
  })
  claimId: string;

  @ApiProperty({
    example: 'claim.created',
    description: 'Event type using dot notation',
  })
  eventType: string;

  @ApiPropertyOptional({
    example: 'Claim created by user',
    description: 'Description of the event',
  })
  description: string | null;

  @ApiProperty({
    example: '2024-01-15T10:00:00Z',
    description: 'Timestamp when the event occurred',
  })
  timestamp: Date;

  @ApiPropertyOptional({
    example: '880e8400-e29b-41d4-a716-446655440001',
    description: 'ID of the actor who triggered the event',
  })
  actorId: string | null;

  @ApiPropertyOptional({
    example: 'user',
    enum: ['user', 'agent', 'system'],
    description: 'Type of actor',
  })
  actorType: string | null;

  @ApiPropertyOptional({
    type: 'object',
    description: 'Event-specific metadata',
    example: { old_status: 'ongoing', new_status: 'approved' },
  })
  metadata: any;
}

export class ClaimDetailsDto extends ClaimDto {
  @ApiProperty({
    type: [ClaimItemDetailsDto],
    description: 'Claim items with their associated evidence, valuations, and evaluations',
  })
  items: ClaimItemDetailsDto[];

  @ApiProperty({
    type: [ConversationDetailsDto],
    description: 'All conversations associated with this claim, including messages',
  })
  conversations: ConversationDetailsDto[];

  @ApiProperty({
    type: [TimelineEntryDto],
    description: 'Complete timeline of events for this claim',
  })
  timeline: TimelineEntryDto[];
}
