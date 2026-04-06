import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEmail,
  IsArray,
  IsBoolean,
  ValidateNested,
  IsNumber,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ClaimItemDto {
  @ApiProperty({
    example: 'electronics',
    description:
      'Category of the item being claimed. Common categories include: electronics, jewelry, furniture, appliances, clothing, etc.',
  })
  @IsString()
  @IsNotEmpty()
  category: string;

  @ApiProperty({
    example: 'Samsung 55" 4K Smart TV',
    description:
      'Detailed description of the item. Should include brand, model, size, and any distinguishing features.',
  })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiPropertyOptional({
    example: 1299.99,
    description:
      'Estimated monetary value of the item. Optional but recommended for accurate claim processing.',
  })
  @IsOptional()
  @IsNumber()
  estimatedValue?: number;
}

export class CreateClaimDto {
  @ApiPropertyOptional({
    example: 'PHX-2024-001',
    description: 'Custom claim ID. If not provided, will be auto-generated in format PHX-YYYY-XXX',
  })
  @IsOptional()
  @IsString()
  claimId?: string;

  @ApiPropertyOptional({ example: 'John Doe', description: 'Name of the claimant' })
  @IsOptional()
  @IsString()
  claimantName?: string;

  @ApiPropertyOptional({
    example: 'john@example.com',
    description: 'Email address of the claimant',
  })
  @IsOptional()
  @IsEmail()
  claimantEmail?: string;

  @ApiProperty({ example: 'ABC Insurance', description: 'Name of the insurance company' })
  @IsString()
  @IsNotEmpty()
  insurerName: string;

  @ApiProperty({ example: 'POL-12345', description: 'Policy number' })
  @IsString()
  @IsNotEmpty()
  policyNumber: string;

  @ApiProperty({
    type: [ClaimItemDto],
    description:
      'Array of items being claimed. Each item will be stored in the claim_items table with a sequential item number. At least one item is required.',
    example: [
      { category: 'electronics', description: 'Samsung 55" 4K Smart TV', estimatedValue: 1299.99 },
      { category: 'furniture', description: 'Leather Sofa Set (3-piece)', estimatedValue: 2499.99 },
    ],
    minItems: 1,
  })
  @IsArray()
  @IsNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => ClaimItemDto)
  items: ClaimItemDto[];

  @ApiPropertyOptional({
    example: 'Home contents claim for fire damage',
    description: 'Summary of the claim',
  })
  @IsOptional()
  @IsString()
  summary?: string;

  // Claim Details
  @ApiPropertyOptional({ example: 'Water damage to kitchen caused by burst pipe' })
  @IsOptional()
  @IsString()
  claimDescription?: string;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsNumber()
  numberOfClaimItems?: number;

  @ApiPropertyOptional({ example: 500.0 })
  @IsOptional()
  @IsNumber()
  excess?: number;

  @ApiPropertyOptional({ example: 10000.0 })
  @IsOptional()
  @IsNumber()
  perItemLimit?: number;

  @ApiPropertyOptional({ example: 50000.0 })
  @IsOptional()
  @IsNumber()
  policyLimit?: number;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  delegatedAuthority?: boolean;

  // Insured Person
  @ApiPropertyOptional({ example: 'John' })
  @IsOptional()
  @IsString()
  insuredFirstName?: string;

  @ApiPropertyOptional({ example: 'Smith' })
  @IsOptional()
  @IsString()
  insuredLastName?: string;

  // Contact Person
  @ApiPropertyOptional({ example: 'Jane' })
  @IsOptional()
  @IsString()
  contactFirstName?: string;

  @ApiPropertyOptional({ example: 'Smith' })
  @IsOptional()
  @IsString()
  contactLastName?: string;

  @ApiPropertyOptional({ example: 'spouse' })
  @IsOptional()
  @IsString()
  relationshipToInsured?: string;

  @ApiPropertyOptional({ example: 'jane.smith@example.com' })
  @IsOptional()
  @IsEmail()
  contactEmail?: string;

  @ApiPropertyOptional({ example: '0412345678' })
  @IsOptional()
  @IsString()
  contactMobile?: string;

  @ApiPropertyOptional({ example: '0298765432' })
  @IsOptional()
  @IsString()
  contactHomePhone?: string;

  @ApiPropertyOptional({ example: 'email' })
  @IsOptional()
  @IsString()
  preferredContact?: string;

  @ApiPropertyOptional({ example: 'ABC Insurance Brokers' })
  @IsOptional()
  @IsString()
  brokerage?: string;

  @ApiPropertyOptional({ default: false, description: 'Whether this is a demo claim' })
  @IsOptional()
  @IsBoolean()
  isDemo?: boolean;
}
