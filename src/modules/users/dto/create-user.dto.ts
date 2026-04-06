import { IsString, IsEmail, IsNotEmpty, IsOptional, IsObject } from 'class-validator';

/**
 * Create User DTO
 *
 * Internal DTO for user creation (used by UsersService).
 * Does not include password validation - that's handled by AuthService.
 *
 * Note: This is for internal use. Public registration uses RegisterDto in auth module.
 */
export class CreateUserDto {
  @IsEmail()
  @IsString()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsOptional()
  passwordHash?: string | null; // Optional - Keycloak handles passwords

  @IsOptional()
  @IsObject()
  metadata?: Record<string, any>;

  @IsString()
  @IsOptional()
  role?: string; // Default role to assign (defaults to 'user')
}
