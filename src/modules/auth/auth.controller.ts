import { Controller, Post, Body, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiHeader,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { TenantGuard } from '@shared/guards/tenant.guard';
import { CurrentTenant, RequestContext } from '@shared/decorators';
import type { TenantRecord } from '@modules/tenant/types/tenant.types';
import { AuthService } from './auth.service';
import { RegisterDto, LoginDto, LoginResponseDto, RefreshTokenDto } from './dto';
import { UserResponseDto } from '@modules/users/dto';
// Note: Zod validation for usersCreateInput removed - users table is in tenant schemas
// RegisterDto handles validation via class-validator decorators

@ApiTags('auth')
@Controller('auth')
@UseGuards(TenantGuard) // Only TenantGuard - registration doesn't require authentication
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Register a new user',
    description:
      'Creates a new user account in the tenant schema. Password must meet security requirements (minimum 8 characters with uppercase, lowercase, number, and special character).',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiResponse({
    status: 201,
    description: 'User registered successfully',
    type: UserResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Validation failed (invalid email format, weak password, missing required fields)',
  })
  @ApiConflictResponse({
    description: 'Email already exists in tenant',
  })
  async register(
    @Body() dto: RegisterDto,
    @CurrentTenant() tenant: TenantRecord,
    @RequestContext() context: RequestContext,
  ): Promise<UserResponseDto> {
    // Pass tenant.slug (not tenant.id) because PrismaTenantClientFactory needs slug for schema name
    return this.authService.register(tenant.slug, dto, context);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Login user via Keycloak',
    description:
      'Authenticates user with Keycloak and returns access token and refresh token. User is automatically synced to tenant database if not exists.',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiResponse({
    status: 200,
    description: 'Login successful',
    type: LoginResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Invalid email or password',
  })
  @ApiBadRequestResponse({
    description: 'Invalid request format',
  })
  async login(
    @Body() dto: LoginDto,
    @CurrentTenant() tenant: TenantRecord,
    @RequestContext() context: RequestContext,
  ): Promise<LoginResponseDto> {
    return this.authService.login(tenant.slug, dto, context);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Refresh access token',
    description:
      'Refreshes the access token using a valid refresh token. Returns new access token and refresh token from Keycloak.',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiResponse({
    status: 200,
    description: 'Token refreshed successfully',
    schema: {
      type: 'object',
      properties: {
        accessToken: { type: 'string' },
        refreshToken: { type: 'string' },
      },
    },
  })
  @ApiUnauthorizedResponse({
    description: 'Invalid or expired refresh token',
  })
  async refreshToken(
    @Body() dto: RefreshTokenDto,
    @CurrentTenant() tenant: TenantRecord,
    @RequestContext() context: RequestContext,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    return this.authService.refreshToken(tenant.slug, dto, context);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Logout user',
    description: 'Invalidates the refresh token in Keycloak. This logs out the user session.',
  })
  @ApiHeader({
    name: 'X-Tenant-Id',
    description: 'Tenant slug (e.g., test-tenant, abc-insurance)',
    required: true,
    example: 'test-tenant',
  })
  @ApiResponse({
    status: 200,
    description: 'Logout successful',
  })
  @ApiUnauthorizedResponse({
    description: 'Invalid refresh token',
  })
  async logout(
    @Body() dto: RefreshTokenDto,
    @CurrentTenant() tenant: TenantRecord,
    @RequestContext() context: RequestContext,
  ): Promise<{ message: string }> {
    await this.authService.logout(tenant.slug, dto.refreshToken, context);
    return { message: 'Logged out successfully' };
  }
}
