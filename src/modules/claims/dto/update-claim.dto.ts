import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsEmail,
  IsArray,
  IsBoolean,
  ValidateNested,
  IsEnum,
  IsNumber,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ClaimItemDto } from './create-claim.dto';

export class UpdateClaimDto {
  @ApiPropertyOptional({ example: 'John Doe' })
  @IsOptional()
  @IsString()
  claimantName?: string;

  @ApiPropertyOptional({ example: 'john@example.com' })
  @IsOptional()
  @IsEmail()
  claimantEmail?: string;

  @ApiPropertyOptional({ example: 'ABC Insurance' })
  @IsOptional()
  @IsString()
  insurerName?: string;

  @ApiPropertyOptional({ example: 'POL-12345' })
  @IsOptional()
  @IsString()
  policyNumber?: string;

  @ApiPropertyOptional({ type: [ClaimItemDto], description: 'List of items to update' })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ClaimItemDto)
  items?: ClaimItemDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  summary?: string;

  @ApiPropertyOptional({ enum: ['ongoing', 'approved', 'rejected', 'pending', 'closed'] })
  @IsOptional()
  @IsEnum(['ongoing', 'approved', 'rejected', 'pending', 'closed'])
  status?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isDemo?: boolean;

  // Claim Details
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  claimDescription?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  numberOfClaimItems?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  excess?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  perItemLimit?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  policyLimit?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  delegatedAuthority?: boolean;

  // Insured Person
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  insuredFirstName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  insuredLastName?: string;

  // Contact Person
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  contactFirstName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  contactLastName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  relationshipToInsured?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  contactEmail?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  contactMobile?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  contactHomePhone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  preferredContact?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  brokerage?: string;
}
