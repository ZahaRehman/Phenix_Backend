import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsNotEmpty, ValidateIf } from 'class-validator';

export class ValidateDemoAccessDto {
  @ApiPropertyOptional({
    example: 'PHX-2024-001',
    description:
      'Claim ID to validate and authenticate (optional, can be used with firstName or policyNumber)',
  })
  @IsOptional()
  @IsString({ message: 'claimId must be a string' })
  @ValidateIf((o) => o.claimId !== undefined && o.claimId !== null)
  @IsNotEmpty({ message: 'claimId should not be empty when provided' })
  claimId?: string;

  @ApiPropertyOptional({
    example: 'John',
    description:
      'First name of the claimant to validate against the claim (optional, validates if provided)',
  })
  @IsOptional()
  @IsString({ message: 'firstName must be a string' })
  @ValidateIf((o) => o.firstName !== undefined && o.firstName !== null)
  @IsNotEmpty({ message: 'firstName should not be empty when provided' })
  firstName?: string;

  @ApiPropertyOptional({
    example: 'POL-12345',
    description:
      'Policy number to validate and authenticate (optional, can be used with claimId and firstName)',
  })
  @IsOptional()
  @IsString({ message: 'policyNumber must be a string' })
  @ValidateIf((o) => o.policyNumber !== undefined && o.policyNumber !== null)
  @IsNotEmpty({ message: 'policyNumber should not be empty when provided' })
  policyNumber?: string;
}
