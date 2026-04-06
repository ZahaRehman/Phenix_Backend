import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class ExtractEmailDto {
  @ApiProperty({
    example:
      'My gold necklace was stolen yesterday in Sydney. Fizah Khalid is my name, I have filed claim with 123ABC id. I bought it 2 years ago for 1500 usd dollars from mantra',
    description: 'Full email content to extract claim details from',
  })
  @IsString()
  @IsNotEmpty()
  email: string;
}

export class ClaimantDto {
  @ApiProperty({ required: false, nullable: true })
  address?: string | null;

  @ApiProperty({ required: false, nullable: true })
  city?: string | null;

  @ApiProperty({ required: false, nullable: true })
  email?: string | null;

  @ApiProperty({ required: false, nullable: true })
  first_name?: string | null;

  @ApiProperty({ required: false, nullable: true })
  full_name?: string | null;

  @ApiProperty({ required: false, nullable: true })
  last_name?: string | null;

  @ApiProperty({ required: false, nullable: true })
  phone?: string | null;
}

export class IncidentDto {
  @ApiProperty({ required: false, nullable: true })
  incident_date?: string | null;

  @ApiProperty({ required: false, nullable: true })
  incident_description?: string | null;

  @ApiProperty({ required: false, nullable: true })
  incident_type?: string | null;

  @ApiProperty({ required: false, nullable: true })
  police_report_reference?: string | null;

  @ApiProperty({ required: false, nullable: true })
  report_date?: string | null;
}

export class InsurerDto {
  [key: string]: any;
}

export class DescribedValueDto {
  @ApiProperty({ required: false, nullable: true })
  amount?: number | null;

  @ApiProperty({ required: false, nullable: true })
  currency?: string | null;

  @ApiProperty({ required: false, nullable: true })
  source?: string | null;
}

export class ItemDto {
  @ApiProperty({ required: false, nullable: true })
  brand?: string | null;

  @ApiProperty({ required: false, nullable: true })
  category?: string | null;

  @ApiProperty({ required: false, nullable: true, type: DescribedValueDto })
  described_value?: DescribedValueDto | null;

  @ApiProperty({ required: false, nullable: true })
  loss_circumstances?: string | null;

  @ApiProperty({ required: false, nullable: true })
  loss_city?: string | null;

  @ApiProperty({ required: false, nullable: true })
  loss_date?: string | null;

  @ApiProperty({ required: false, nullable: true })
  name?: string | null;

  @ApiProperty({ required: false, nullable: true })
  other_item_details?: string | null;
}

export class PolicyDto {
  @ApiProperty({ required: false, nullable: true })
  other_policy_details?: string | null;

  @ApiProperty({ required: false, nullable: true })
  policy_holder_name?: string | null;

  @ApiProperty({ required: false, nullable: true })
  policy_id?: string | null;
}

export class ExtractEmailResponseDto {
  @ApiProperty({ required: false, nullable: true })
  claim_id?: string | null;

  @ApiProperty({ required: false, nullable: true, type: ClaimantDto })
  claimant?: ClaimantDto | null;

  @ApiProperty({ required: false, nullable: true, type: IncidentDto })
  incident?: IncidentDto | null;

  @ApiProperty({ required: false, nullable: true, type: InsurerDto })
  insurer?: InsurerDto | null;

  @ApiProperty({ required: false, nullable: true, type: [ItemDto] })
  items?: ItemDto[] | null;

  @ApiProperty({ required: false, nullable: true })
  other_details?: string | null;

  @ApiProperty({ required: false, nullable: true, type: PolicyDto })
  policy?: PolicyDto | null;
}
