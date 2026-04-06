import {
  Injectable,
  ConflictException,
  Logger,
  BadRequestException,
  InternalServerErrorException,
  UnauthorizedException,
  Inject,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { EventBusService } from '@shared/events/event-bus.service';
import { RequestContext } from '@shared/decorators/request-context.decorator';
import { IUsersService } from '@modules/users/users.interface';
import { IAuthService } from './auth.interface';
import { RegisterDto, LoginDto, LoginResponseDto, RefreshTokenDto } from './dto';
import { UserResponseDto } from '@modules/users/dto';
import { AUTH_EVENT_TYPES, UserRegisteredPayload } from './events/auth-events';
import { PasswordHasher } from './providers/password-hasher.provider';
import type { UserRecord } from '@modules/users/repositories/users.prisma.repository';
import { SessionsPrismaRepository } from './repositories/sessions.prisma.repository';
import { IKeycloakService } from './keycloak/keycloak.interface';
import { IKeycloakSyncService } from './keycloak/keycloak-sync.interface';
import { ITenantAccessService } from './keycloak/tenant-access.interface';
import { TenantsRepository } from '@modules/tenant/repositories/tenants.repository';
import {
  KeycloakConfig,
  KeycloakTokenResponse,
  KeycloakDecodedToken,
} from './types/keycloak.types';
import axios from 'axios';
import * as jwt from 'jsonwebtoken';
import * as crypto from 'crypto';

const KEYCLOAK_API_TIMEOUT_MS = 10000; // 10 seconds
const DEFAULT_SESSION_EXPIRATION_MS = 30 * 60 * 1000; // 30 minutes
const GRANT_TYPE_PASSWORD = 'password';
const GRANT_TYPE_REFRESH_TOKEN = 'refresh_token';
const CONTENT_TYPE_FORM_URLENCODED = 'application/x-www-form-urlencoded';

@Injectable()
export class AuthService implements IAuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @Inject('IUsersService')
    private readonly usersService: IUsersService,
    @Inject('PasswordHasher')
    private readonly passwordHasher: PasswordHasher,
    private readonly jwtService: JwtService,
    private readonly eventBus: EventBusService,
    private readonly sessionsRepository: SessionsPrismaRepository,
    private readonly configService: ConfigService,
    @Inject('IKeycloakService')
    private readonly keycloakService: IKeycloakService,
    @Inject('IKeycloakSyncService')
    private readonly keycloakSyncService: IKeycloakSyncService,
    @Inject('ITenantAccessService')
    private readonly tenantAccessService: ITenantAccessService,
    private readonly tenantsRepository: TenantsRepository,
  ) {}

  private getKeycloakConfig(): KeycloakConfig {
    const config = this.configService.get<KeycloakConfig>('keycloak');
    if (!config) {
      throw new InternalServerErrorException('Keycloak configuration is not available');
    }
    return config;
  }

  async register(
    tenantSlug: string,
    dto: RegisterDto,
    context: RequestContext,
  ): Promise<UserResponseDto> {
    const startTime = Date.now();

    this.logger.debug('Starting user registration', {
      tenantSlug,
      email: dto.email,
      correlationId: context.correlationId,
    });

    try {
      await this.validateEmailUniqueness(tenantSlug, dto.email);

      const tenant = await this.tenantsRepository.findBySlug(tenantSlug);
      if (!tenant) {
        throw new BadRequestException(`Tenant '${tenantSlug}' not found`);
      }

      // 3. Check if user already exists in Keycloak
      const existingKeycloakUser = await this.keycloakService.findUserByEmail(dto.email);
      if (existingKeycloakUser) {
        throw new ConflictException(`A user with email ${dto.email} already exists.`);
      }

      // 4. Extract firstName and lastName from metadata
      const firstName = dto.metadata?.firstName || '';
      const lastName = dto.metadata?.lastName || '';

      // 5. Create user in Keycloak first
      let keycloakUserId: string;
      try {
        keycloakUserId = await this.keycloakService.createUser({
          email: dto.email,
          password: dto.password,
          firstName,
          lastName,
          emailVerified: true, // Auto-verify email for API registrations
        });
      } catch (error: any) {
        // Handle Keycloak errors
        if (error.message?.includes('already exists')) {
          throw new ConflictException(`A user with email ${dto.email} already exists.`);
        }
        this.logger.error('Failed to create user in Keycloak', {
          email: dto.email,
          error: error.message || String(error),
        });
        throw new InternalServerErrorException(
          'Failed to create user account. Please try again later.',
        );
      }

      // 6. Sync user to tenant database (without password hash)
      let user: UserRecord;
      try {
        user = await this.keycloakSyncService.syncUserToTenant(
          tenantSlug,
          keycloakUserId,
          dto.email,
          {
            firstName,
            lastName,
            emailVerified: true,
          },
        );
      } catch (error) {
        this.logger.error('Failed to sync user to tenant database', {
          tenantSlug,
          keycloakUserId,
          email: dto.email,
          error: error instanceof Error ? error.message : String(error),
        });
        throw new InternalServerErrorException(
          'User created in Keycloak but failed to sync to database. Please contact support. error is: ' +
            '11111' +
            error +
            '22222' +
            tenantSlug +
            '33333' +
            keycloakUserId +
            '44444' +
            dto.email,
        );
      }

      // 7. Grant tenant access via Keycloak groups
      try {
        await this.tenantAccessService.grantTenantAccess(keycloakUserId, tenantSlug);
      } catch (error) {
        // Log error but don't fail - user is created, group can be added later
        this.logger.warn('Failed to grant tenant access', {
          tenantSlug,
          keycloakUserId,
          error: error instanceof Error ? error.message : String(error),
        });
      }

      // 8. Get user DTO for response
      const userDto = await this.usersService.findByEmail(tenantSlug, dto.email);
      if (!userDto) {
        throw new InternalServerErrorException('User was created but could not be retrieved.');
      }

      this.logger.log('User registered successfully', {
        userId: user.id,
        keycloakUserId,
        tenantSlug,
        email: userDto.email,
        correlationId: context.correlationId,
        duration: `${Date.now() - startTime}ms`,
      });

      // 9. Emit event
      this.emitUserRegisteredEvent(user, tenant.id, context).catch((error) => {
        this.logger.warn('Failed to emit user.registered event', {
          userId: user.id,
          tenantSlug,
          correlationId: context.correlationId,
          error: error instanceof Error ? error.message : String(error),
        });
      });

      // 10. Return DTO (excludes password hash)
      return userDto;
    } catch (error) {
      // Re-throw known exceptions
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof InternalServerErrorException
      ) {
        throw error;
      }

      // Log and wrap unexpected errors
      this.logger.error('User registration failed with unexpected error', {
        tenantSlug,
        email: dto.email,
        correlationId: context.correlationId,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        duration: `${Date.now() - startTime}ms`,
      });

      throw new InternalServerErrorException(
        'Failed to register user. Please try again later. error is: ' + error,
      );
    }
  }

  private async validateEmailUniqueness(tenantSlug: string, email: string): Promise<void> {
    const emailExists = await this.usersService.emailExists(tenantSlug, email);

    if (emailExists) {
      this.logger.warn('Registration attempt with existing email', {
        tenantSlug,
        email,
      });

      throw new ConflictException(
        `A user with email ${email} already exists in this organization.`,
      );
    }
  }

  /**
   * Emit user registered event
   */
  private async emitUserRegisteredEvent(
    user: UserRecord,
    tenantId: string,
    context: RequestContext,
  ): Promise<void> {
    await this.eventBus.emitEvent<UserRegisteredPayload>(
      AUTH_EVENT_TYPES.USER_REGISTERED,
      'auth',
      {
        userId: user.id,
        email: user.email,
        registrationMethod: 'email',
        isGuest: false,
      },
      tenantId,
      {
        id: user.id,
        role: 'user',
      },
      {
        correlationId: context.correlationId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
      },
    );

    this.logger.debug('User registered event emitted', {
      userId: user.id,
      tenantId,
      correlationId: context.correlationId,
    });
  }

  async login(
    tenantSlug: string,
    dto: LoginDto,
    context: RequestContext,
  ): Promise<LoginResponseDto> {
    const startTime = Date.now();

    this.logger.debug('Starting user login via Keycloak', {
      tenantSlug,
      email: dto.email,
      correlationId: context.correlationId,
    });

    try {
      // 1. Authenticate with Keycloak token endpoint
      const tokenResponse = await this.callKeycloakTokenEndpoint('password', {
        username: dto.email,
        password: dto.password,
      });

      // 2. Validate token response
      const { access_token: accessToken, refresh_token: refreshToken } = tokenResponse;
      if (!accessToken || !refreshToken) {
        throw new InternalServerErrorException('Invalid response from Keycloak');
      }

      // 3. Decode token to get user info
      const decodedToken = this.decodeKeycloakToken(accessToken);
      const { keycloakUserId, email } = this.extractTokenInfo(decodedToken);

      // 4. Sync user to tenant database if not exists
      let user: UserRecord;
      try {
        user = await this.keycloakSyncService.syncUserFromToken(tenantSlug, {
          sub: keycloakUserId,
          email,
          preferred_username: decodedToken.preferred_username,
          given_name: decodedToken.given_name,
          family_name: decodedToken.family_name,
          email_verified: decodedToken.email_verified,
          groups: decodedToken.groups || [],
        });
      } catch (error) {
        // Log error but continue - user exists in Keycloak
        this.logger.warn('Failed to sync user to tenant database during login', {
          tenantSlug,
          keycloakUserId,
          email,
          error: error instanceof Error ? error.message : String(error),
        });
        // Try to get user from DB
        const foundUser = await this.usersService.findEntityByEmail(tenantSlug, email);
        if (!foundUser) {
          throw new InternalServerErrorException(
            'User authenticated but could not be synced to database.',
          );
        }
        user = foundUser;
      }

      this.logger.log('User logged in successfully via Keycloak', {
        userId: user.id,
        keycloakUserId,
        tenantSlug,
        email: user.email,
        correlationId: context.correlationId,
        duration: `${Date.now() - startTime}ms`,
      });

      // 5. Get user DTO for response
      const userDto = await this.usersService.findByEmail(tenantSlug, email);
      if (!userDto) {
        throw new InternalServerErrorException('User authenticated but could not be retrieved.');
      }

      const keycloakRoles = this.extractRolesFromToken(decodedToken);
      const mergedRoles = Array.from(new Set([...keycloakRoles, ...(userDto.roles || [])]));
      userDto.roles = mergedRoles;

      await this.createOrUpdateSession(
        tenantSlug,
        user.id,
        refreshToken,
        decodedToken,
        tokenResponse,
        context,
      );

      return {
        accessToken,
        refreshToken,
        user: userDto,
      };
    } catch (error) {
      // Re-throw known exceptions
      if (error instanceof UnauthorizedException || error instanceof InternalServerErrorException) {
        throw error;
      }

      // Log and wrap unexpected errors
      this.logger.error('User login failed with unexpected error', {
        tenantSlug,
        email: dto.email,
        correlationId: context.correlationId,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        duration: `${Date.now() - startTime}ms`,
      });

      throw new InternalServerErrorException('Failed to process login. Please try again later.');
    }
  }

  private async callKeycloakTokenEndpoint(
    grantType: 'password' | 'refresh_token',
    params: {
      username?: string;
      password?: string;
      refreshToken?: string;
    },
  ): Promise<KeycloakTokenResponse> {
    const config = this.getKeycloakConfig();
    const tokenEndpoint = config.tokenEndpoint;
    const clientId = config.clientId;
    const clientSecret = config.clientSecret;

    const requestParams = new URLSearchParams();
    requestParams.append(
      'grant_type',
      grantType === 'password' ? GRANT_TYPE_PASSWORD : GRANT_TYPE_REFRESH_TOKEN,
    );

    if (grantType === 'password') {
      if (!params.username || !params.password) {
        throw new BadRequestException('Username and password are required for password grant');
      }
      requestParams.append('username', params.username);
      requestParams.append('password', params.password);
    } else {
      if (!params.refreshToken) {
        throw new BadRequestException('Refresh token is required for refresh_token grant');
      }
      requestParams.append('refresh_token', params.refreshToken);
    }

    try {
      // Try Basic Auth first (preferred for confidential clients)
      const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
      const response = await axios.post<KeycloakTokenResponse>(tokenEndpoint, requestParams, {
        headers: {
          'Content-Type': CONTENT_TYPE_FORM_URLENCODED,
          Authorization: `Basic ${basicAuth}`,
        },
        timeout: KEYCLOAK_API_TIMEOUT_MS,
      });
      return response.data;
    } catch (error: any) {
      // If Basic Auth fails, try with client credentials in body
      if (
        error.response?.status === 401 ||
        error.code === 'ECONNREFUSED' ||
        error.code === 'ETIMEDOUT'
      ) {
        try {
          requestParams.append('client_id', clientId);
          requestParams.append('client_secret', clientSecret);

          const response = await axios.post<KeycloakTokenResponse>(tokenEndpoint, requestParams, {
            headers: {
              'Content-Type': CONTENT_TYPE_FORM_URLENCODED,
            },
            timeout: KEYCLOAK_API_TIMEOUT_MS,
          });
          return response.data;
        } catch (retryError: any) {
          this.handleKeycloakTokenError(retryError, grantType, params.username);
          throw retryError;
        }
      } else {
        this.handleKeycloakTokenError(error, grantType, params.username);
        throw error;
      }
    }
  }

  private async callKeycloakLogoutEndpoint(refreshToken: string): Promise<void> {
    const config = this.getKeycloakConfig();
    const logoutEndpoint = config.logoutEndpoint;
    const clientId = config.clientId;
    const clientSecret = config.clientSecret;

    try {
      const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
      await axios.post(
        logoutEndpoint,
        new URLSearchParams({
          refresh_token: refreshToken,
          client_id: clientId,
          client_secret: clientSecret,
        }),
        {
          headers: {
            'Content-Type': CONTENT_TYPE_FORM_URLENCODED,
            Authorization: `Basic ${basicAuth}`,
          },
          timeout: KEYCLOAK_API_TIMEOUT_MS,
        },
      );
    } catch (error: any) {
      // Log error but don't fail - token may already be invalid
      this.logger.warn('Keycloak logout endpoint returned error (token may already be invalid)', {
        error: error.response?.data || error.message || String(error),
      });
      // Don't throw - logout is best-effort
    }
  }

  /**
   * Handle Keycloak token endpoint errors and convert to appropriate exceptions
   */
  private handleKeycloakTokenError(
    error: any,
    grantType: 'password' | 'refresh_token',
    email?: string,
  ): void {
    if (error.code === 'ECONNREFUSED' || error.code === 'ETIMEDOUT') {
      this.logger.error('Keycloak connection error', {
        grantType,
        email,
        error: error.message || String(error),
      });
      throw new InternalServerErrorException(
        'Authentication service is currently unavailable. Please try again later.',
      );
    }

    if (error.response?.status === 401) {
      if (grantType === 'password') {
        this.logger.warn('Invalid credentials during Keycloak login', { email });
        throw new UnauthorizedException('Invalid email or password.');
      } else {
        throw new UnauthorizedException('Invalid or expired refresh token.');
      }
    }

    if (error.response?.status === 400) {
      const errorDescription = error.response?.data?.error_description || '';
      if (errorDescription.includes('Invalid user credentials')) {
        throw new UnauthorizedException('Invalid email or password.');
      }
      if (errorDescription.includes('Account is not fully set up')) {
        throw new UnauthorizedException('Account is not fully set up. Please contact support.');
      }
      if (grantType === 'refresh_token') {
        throw new UnauthorizedException('Invalid or expired refresh token.');
      }
      throw new BadRequestException('Invalid request.');
    }

    if (error.response?.status === 403) {
      throw new UnauthorizedException('Access denied.');
    }

    // Re-throw other errors
    throw error;
  }

  // ============================================================================
  // Token Utilities
  // ============================================================================

  /**
   * Decode and validate Keycloak JWT token
   *
   * @param accessToken - JWT access token from Keycloak
   * @returns Decoded token with proper typing
   * @throws InternalServerErrorException if token cannot be decoded
   */
  private decodeKeycloakToken(accessToken: string): KeycloakDecodedToken {
    const decodedToken = jwt.decode(accessToken) as KeycloakDecodedToken | null;
    if (!decodedToken) {
      throw new InternalServerErrorException('Failed to decode Keycloak token');
    }
    return decodedToken;
  }

  /**
   * Extract user information from decoded token
   *
   * @param decodedToken - Decoded JWT token
   * @returns Object with keycloakUserId and email
   * @throws InternalServerErrorException if required fields are missing
   */
  private extractTokenInfo(decodedToken: KeycloakDecodedToken): {
    keycloakUserId: string;
    email: string;
  } {
    const keycloakUserId = decodedToken.sub;
    const email = decodedToken.email || decodedToken.preferred_username;

    if (!keycloakUserId) {
      throw new InternalServerErrorException('User ID not found in token');
    }

    if (!email) {
      throw new InternalServerErrorException('Email not found in token');
    }

    return { keycloakUserId, email };
  }

  private extractRolesFromToken(decodedToken: KeycloakDecodedToken): string[] {
    const roles: string[] = [];

    if (decodedToken.realm_access?.roles) {
      roles.push(...decodedToken.realm_access.roles);
    }

    const filteredRoles = roles.filter((role) => {
      return (
        role &&
        !role.startsWith('default-roles-') &&
        role !== 'offline_access' &&
        role !== 'uma_authorization'
      );
    });

    return filteredRoles;
  }

  /**
   * Hash refresh token using SHA-256 (deterministic for comparison)
   *
   * @param refreshToken - Refresh token to hash
   * @returns SHA-256 hash of the refresh token
   */
  private hashRefreshToken(refreshToken: string): string {
    return crypto.createHash('sha256').update(refreshToken).digest('hex');
  }

  private async generateAccessToken(userId: string, tenantId: string): Promise<string> {
    const payload = {
      sub: userId,
      tenantId,
      type: 'access',
    };

    return this.jwtService.signAsync(payload);
  }

  private generateRefreshToken(): string {
    return crypto.randomBytes(32).toString('base64url');
  }

  private calculateKeycloakExpiration(
    decodedToken: KeycloakDecodedToken,
    refreshExpiresIn?: number,
  ): Date {
    // If refresh_expires_in is provided, use it
    if (refreshExpiresIn) {
      return new Date(Date.now() + refreshExpiresIn * 1000);
    }

    // Otherwise, try to get from token (exp claim)
    if (decodedToken?.exp) {
      return new Date(decodedToken.exp * 1000);
    }

    // Default to 30 minutes if nothing is available
    return new Date(Date.now() + DEFAULT_SESSION_EXPIRATION_MS);
  }

  private async createOrUpdateSession(
    tenantSlug: string,
    userId: string,
    refreshToken: string,
    decodedToken: KeycloakDecodedToken,
    tokenResponse: KeycloakTokenResponse,
    context: RequestContext,
  ): Promise<void> {
    try {
      const refreshTokenHash = this.hashRefreshToken(refreshToken);
      const keycloakSessionId = decodedToken.sid;
      const expiresAt = this.calculateKeycloakExpiration(
        decodedToken,
        tokenResponse.refresh_expires_in,
      );

      // Check if session already exists (by refresh token hash)
      const existingSession = await this.sessionsRepository.findByKeycloakRefreshTokenHash(
        tenantSlug,
        refreshTokenHash,
      );

      if (existingSession) {
        // Update existing session
        await this.sessionsRepository.update(tenantSlug, existingSession.id, {
          keycloakRefreshTokenHash: refreshTokenHash,
          expiresAt,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          isActive: true,
          lastActivity: new Date(),
        });
      } else {
        // Create new session
        await this.sessionsRepository.create(tenantSlug, {
          userId,
          keycloakSessionId,
          keycloakRefreshTokenHash: refreshTokenHash,
          expiresAt,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
        });
      }

      this.logger.debug('Session created/updated in local database', {
        userId,
        tenantSlug,
        correlationId: context.correlationId,
      });
    } catch (sessionError) {
      // Log but don't fail if session creation fails
      this.logger.warn('Failed to create/update session in local database', {
        userId,
        tenantSlug,
        correlationId: context.correlationId,
        error: sessionError instanceof Error ? sessionError.message : String(sessionError),
      });
    }
  }

  private async updateSessionFromRefresh(
    tenantSlug: string,
    oldRefreshToken: string,
    newRefreshToken: string,
    decodedToken: KeycloakDecodedToken,
    tokenResponse: KeycloakTokenResponse,
    context: RequestContext,
  ): Promise<void> {
    try {
      const oldRefreshTokenHash = this.hashRefreshToken(oldRefreshToken);
      const newRefreshTokenHash = this.hashRefreshToken(newRefreshToken);

      // Find session by old refresh token hash
      const session = await this.sessionsRepository.findByKeycloakRefreshTokenHash(
        tenantSlug,
        oldRefreshTokenHash,
      );

      if (session) {
        // Update session with new refresh token
        const expiresAt = this.calculateKeycloakExpiration(
          decodedToken,
          tokenResponse.refresh_expires_in,
        );

        await this.sessionsRepository.update(tenantSlug, session.id, {
          keycloakRefreshTokenHash: newRefreshTokenHash,
          expiresAt,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          lastActivity: new Date(),
          isActive: true, // Ensure it's active
        });

        this.logger.debug('Session updated in local database', {
          sessionId: session.id,
          tenantSlug,
          correlationId: context.correlationId,
        });
      } else {
        // Session not found - might be from before migration or expired
        this.logger.warn('Session not found for refresh token', {
          tenantSlug,
          correlationId: context.correlationId,
        });
      }
    } catch (sessionError) {
      // Log but don't fail refresh if session update fails
      this.logger.warn('Failed to update session in local database', {
        tenantSlug,
        correlationId: context.correlationId,
        error: sessionError instanceof Error ? sessionError.message : String(sessionError),
      });
    }
  }

  private async deactivateSession(
    tenantSlug: string,
    refreshToken: string,
    context: RequestContext,
  ): Promise<void> {
    try {
      const refreshTokenHash = this.hashRefreshToken(refreshToken);
      const session = await this.sessionsRepository.findByKeycloakRefreshTokenHash(
        tenantSlug,
        refreshTokenHash,
      );

      if (session) {
        await this.sessionsRepository.update(tenantSlug, session.id, {
          isActive: false,
          lastActivity: new Date(),
        });

        this.logger.debug('Session marked inactive in local database', {
          sessionId: session.id,
          tenantSlug,
          correlationId: context.correlationId,
        });
      } else {
        this.logger.warn('Session not found for logout', {
          tenantSlug,
          correlationId: context.correlationId,
        });
      }
    } catch (sessionError) {
      // Log but don't fail logout if session update fails
      this.logger.warn('Failed to update session in local database during logout', {
        tenantSlug,
        correlationId: context.correlationId,
        error: sessionError instanceof Error ? sessionError.message : String(sessionError),
      });
    }
  }

  /**
   * Calculate expiration date from expiry string (legacy method)
   *
   * @param expiryString - Expiry string (e.g., '7d', '30m', '2h')
   * @returns Expiration Date
   */
  private calculateExpirationDate(expiryString: string): Date {
    const match = expiryString.match(/^(\d+)([dhms])$/);
    if (!match) {
      // Default to 7 days if format is invalid
      return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    }

    const value = parseInt(match[1], 10);
    const unit = match[2];

    let milliseconds: number;
    switch (unit) {
      case 'd':
        milliseconds = value * 24 * 60 * 60 * 1000;
        break;
      case 'h':
        milliseconds = value * 60 * 60 * 1000;
        break;
      case 'm':
        milliseconds = value * 60 * 1000;
        break;
      case 's':
        milliseconds = value * 1000;
        break;
      default:
        milliseconds = 7 * 24 * 60 * 60 * 1000; // Default 7 days
    }

    return new Date(Date.now() + milliseconds);
  }

  /**
   * Refresh access token using Keycloak refresh token endpoint
   *
   * @param tenantSlug - Tenant slug
   * @param dto - Refresh token DTO
   * @param context - Request context
   * @returns New access token and refresh token from Keycloak
   * @throws UnauthorizedException if refresh token is invalid
   */
  async refreshToken(
    tenantSlug: string,
    dto: RefreshTokenDto,
    context: RequestContext,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const startTime = Date.now();

    this.logger.debug('Starting token refresh via Keycloak', {
      tenantSlug,
      correlationId: context.correlationId,
    });

    try {
      // 1. Call Keycloak refresh token endpoint
      const tokenResponse = await this.callKeycloakTokenEndpoint('refresh_token', {
        refreshToken: dto.refreshToken,
      });

      // 2. Validate token response
      const { access_token: accessToken, refresh_token: refreshToken } = tokenResponse;
      if (!accessToken || !refreshToken) {
        throw new InternalServerErrorException('Invalid response from Keycloak');
      }

      // 3. Decode new access token to get session info
      const decodedToken = this.decodeKeycloakToken(accessToken);

      // 4. Update session in local database
      await this.updateSessionFromRefresh(
        tenantSlug,
        dto.refreshToken,
        refreshToken,
        decodedToken,
        tokenResponse,
        context,
      );

      this.logger.log('Token refreshed successfully via Keycloak', {
        tenantSlug,
        correlationId: context.correlationId,
        duration: `${Date.now() - startTime}ms`,
      });

      return {
        accessToken,
        refreshToken,
      };
    } catch (error) {
      // Re-throw known exceptions
      if (error instanceof UnauthorizedException || error instanceof InternalServerErrorException) {
        throw error;
      }

      // Log and wrap unexpected errors
      this.logger.error('Token refresh failed with unexpected error', {
        tenantSlug,
        correlationId: context.correlationId,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        duration: `${Date.now() - startTime}ms`,
      });

      throw new InternalServerErrorException('Failed to refresh token. Please try again later.');
    }
  }

  async logout(tenantSlug: string, refreshToken: string, context: RequestContext): Promise<void> {
    const startTime = Date.now();

    this.logger.debug('Starting user logout via Keycloak', {
      tenantSlug,
      correlationId: context.correlationId,
    });

    try {
      // 1. Mark session inactive in local database (before Keycloak logout)
      await this.deactivateSession(tenantSlug, refreshToken, context);

      // 2. Call Keycloak logout endpoint
      await this.callKeycloakLogoutEndpoint(refreshToken);

      this.logger.log('User logged out successfully via Keycloak', {
        tenantSlug,
        correlationId: context.correlationId,
        duration: `${Date.now() - startTime}ms`,
      });
    } catch (error) {
      // Log but don't fail - logout is best-effort
      this.logger.error('Logout failed with unexpected error', {
        tenantSlug,
        correlationId: context.correlationId,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        duration: `${Date.now() - startTime}ms`,
      });
      // Don't throw - logout is best-effort
    }
  }
}
