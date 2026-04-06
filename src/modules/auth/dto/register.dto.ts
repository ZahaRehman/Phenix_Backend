import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsString,
  IsNotEmpty,
  MinLength,
  IsOptional,
  Matches,
  IsObject,
  ValidateIf,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { AUTH_CONSTANTS } from '../constants/auth.constants';

export class RegisterDto {
  @ApiProperty({
    example: 'user@example.com',
    description: 'User email address (will be normalized to lowercase)',
  })
  @IsEmail({}, { message: 'Please provide a valid email address' })
  @IsNotEmpty({ message: 'Email is required' })
  @IsString()
  @Transform(({ value }: { value: string }) => (value ? value.toLowerCase().trim() : value))
  email: string;

  @ApiProperty({
    example: 'SecurePassword123!',
    description: `User password (minimum ${AUTH_CONSTANTS.PASSWORD.MIN_LENGTH} characters, must contain uppercase, lowercase, number, and special character)`,
    minLength: AUTH_CONSTANTS.PASSWORD.MIN_LENGTH,
  })
  @IsString()
  @IsNotEmpty({ message: 'Password is required' })
  @MinLength(AUTH_CONSTANTS.PASSWORD.MIN_LENGTH, {
    message: `Password must be at least ${AUTH_CONSTANTS.PASSWORD.MIN_LENGTH} characters long`,
  })
  @Matches(AUTH_CONSTANTS.PASSWORD.PATTERN, {
    message:
      'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character (@$!%*?&)',
  })
  password: string;

  @ApiPropertyOptional({
    example: { firstName: 'John', lastName: 'Doe' },
    description: 'Optional user metadata (JSON object)',
    type: 'object',
    nullable: true,
  })
  @IsOptional()
  @ValidateIf((o: RegisterDto) => o.metadata !== undefined)
  @IsObject({ message: 'Metadata must be a valid JSON object' })
  @Transform(({ value }: { value?: Record<string, any> }) => (value ? value : {}))
  metadata?: Record<string, any>;
}
