import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import * as jwt from 'jsonwebtoken';
import * as jwksClient from 'jwks-rsa';

type SigningKey = jwksClient.SigningKey;

@Injectable()
export class KeycloakAuthGuard implements CanActivate {
  private readonly logger = new Logger(KeycloakAuthGuard.name);
  private jwksClient: jwksClient.JwksClient;

  constructor(private readonly configService: ConfigService) {
    const keycloakConfig = this.configService.get('keycloak');
    const jwksUri = keycloakConfig.jwksUri;

    // Initialize JWKS client with caching
    this.jwksClient = jwksClient.default({
      jwksUri,
      cache: true,
      cacheMaxAge: 10 * 60 * 1000, // 10 minutes
      rateLimit: true,
      jwksRequestsPerMinute: 5,
    });
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractTokenFromHeader(request);

    if (!token) {
      this.logger.warn('Authorization token missing', {
        path: request.url,
        method: request.method,
      });
      throw new UnauthorizedException(
        'Authorization token is required. Please provide a Bearer token in the Authorization header.',
      );
    }

    try {
      // Verify and decode token
      const payload = await this.verifyToken(token);

      // Validate issuer
      const keycloakConfig = this.configService.get('keycloak');
      const expectedIssuer = `${keycloakConfig.serverUrl}/realms/${keycloakConfig.realm}`;
      if (payload.iss !== expectedIssuer) {
        this.logger.warn('Token issuer mismatch', {
          expected: expectedIssuer,
          actual: payload.iss,
        });
        throw new UnauthorizedException('Invalid token issuer.');
      }

      // Extract user information
      const keycloakUserId = payload.sub;
      const email = payload.email || payload.preferred_username;
      const groups: string[] = payload.groups || [];

      // Attach user info to request
      request.user = {
        id: keycloakUserId,
        email,
        groups,
        tenantId: payload.tenantId,
      };

      // If tenant is already resolved by TenantGuard, validate tenant access
      if (request.tenant) {
        const tenantSlug = request.tenant.slug;
        const tenantGroup = `tenant:${tenantSlug}`;
        const hasAccess = groups.some((g) => g === tenantGroup || g === `/tenant:${tenantSlug}`);

        if (!hasAccess) {
          this.logger.warn('User does not have access to tenant', {
            keycloakUserId,
            email,
            tenantSlug,
            groups,
          });
          throw new UnauthorizedException(`You do not have access to tenant '${tenantSlug}'.`);
        }
      }

      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }

      const errorMessage = error instanceof Error ? error.message : String(error);

      if (errorMessage.includes('expired') || errorMessage.includes('TokenExpiredError')) {
        this.logger.warn('Token expired', {
          error: errorMessage,
        });
        throw new UnauthorizedException('Token has expired. Please refresh your token.');
      }

      this.logger.error('Token validation failed', {
        error: errorMessage,
      });
      throw new UnauthorizedException('Invalid or expired token.');
    }
  }

  /**
   * Extract Bearer token from Authorization header
   */
  private extractTokenFromHeader(request: Request): string | null {
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return null;
    }
    return authHeader.substring(7);
  }

  /**
   * Verify JWT token signature using JWKS
   */
  private async verifyToken(token: string): Promise<any> {
    return new Promise((resolve, reject) => {
      // Decode token to get header (without verification)
      const decoded = jwt.decode(token, { complete: true });
      if (!decoded || typeof decoded === 'string') {
        return reject(new Error('Invalid token format'));
      }

      const { header } = decoded;

      // Get signing key from JWKS
      this.jwksClient.getSigningKey(
        header.kid,
        (err: Error | null, key: SigningKey | undefined) => {
          if (err) {
            return reject(err);
          }

          if (!key) {
            return reject(new Error('Signing key not found'));
          }

          const signingKey = key.getPublicKey();

          jwt.verify(
            token,
            signingKey,
            {
              algorithms: ['RS256'],
              complete: false,
              clockTolerance: 30,
            },
            (verifyErr, decodedToken) => {
              if (verifyErr) {
                if (verifyErr.name === 'TokenExpiredError') {
                  this.logger.warn('Token has expired', {
                    expiredAt: (verifyErr as any).expiredAt,
                  });
                }
                return reject(verifyErr);
              }
              resolve(decodedToken);
            },
          );
        },
      );
    });
  }
}

// Extend Express Request interface
declare module 'express' {
  interface Request {
    user?: {
      id: string; // Keycloak user ID (sub)
      email?: string;
      groups?: string[];
      tenantId?: string;
    };
  }
}
