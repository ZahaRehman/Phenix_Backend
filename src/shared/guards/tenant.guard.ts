import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  Logger,
} from '@nestjs/common';
import { TenantsRepository } from '@modules/tenant/repositories/tenants.repository';
import type { TenantRecord } from '@modules/tenant/types/tenant.types';

/**
 * Tenant Guard
 *
 * Extracts tenant identifier from request header (X-Tenant-Id) and
 * validates that the tenant exists and is active.
 *
 * Attaches the tenant object to the request for use in controllers/services.
 *
 * Usage:
 * ```typescript
 * @Controller('claims')
 * @UseGuards(TenantGuard)
 * export class ClaimsController {
 *   @Get()
 *   async getClaims(@Request() req) {
 *     // req.tenant is available here
 *     return this.service.getClaims(req.tenant.id);
 *   }
 * }
 * ```
 */
@Injectable()
export class TenantGuard implements CanActivate {
  private readonly logger = new Logger(TenantGuard.name);

  constructor(private readonly tenantsRepository: TenantsRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    // Extract tenant identifier from header
    const tenantSlug = this.extractTenantFromRequest(request);

    if (!tenantSlug) {
      this.logger.warn('Tenant not specified in request', {
        headers: Object.keys(request.headers),
        path: request.url,
      });
      throw new UnauthorizedException('Tenant not specified. Please provide X-Tenant-Id header.');
    }

    // Lookup tenant in database
    const tenant = await this.tenantsRepository.findBySlug(tenantSlug);

    if (!tenant) {
      this.logger.warn('Tenant not found', {
        tenantSlug,
        path: request.url,
      });
      throw new UnauthorizedException(`Tenant '${tenantSlug}' not found.`);
    }

    if (tenant.status !== 'active') {
      this.logger.warn('Inactive tenant access attempt', {
        tenantSlug,
        status: tenant.status,
        path: request.url,
      });
      throw new UnauthorizedException(
        `Tenant '${tenantSlug}' is ${tenant.status}. Only active tenants can access the system.`,
      );
    }

    // Attach tenant to request object for use in controllers/services
    request.tenant = tenant;

    this.logger.debug('Tenant resolved', {
      tenantId: tenant.id,
      tenantSlug: tenant.slug,
      path: request.url,
    });

    return true;
  }

  /**
   * Extract tenant identifier from request
   *
   * Priority:
   * 1. X-Tenant-Id header (primary method for header-based approach)
   * 2. X-Tenant-Slug header (alternative)
   *
   * @param request - Express request object
   * @returns Tenant slug or null
   */
  private extractTenantFromRequest(request: any): string | null {
    // Primary header: X-Tenant-Id (can contain slug or UUID)
    const tenantId = request.headers['x-tenant-id'] || request.headers['X-Tenant-Id'];

    if (tenantId) {
      return tenantId.toString().trim();
    }

    // Alternative header: X-Tenant-Slug
    const tenantSlug = request.headers['x-tenant-slug'] || request.headers['X-Tenant-Slug'];

    if (tenantSlug) {
      return tenantSlug.toString().trim();
    }

    return null;
  }
}

/**
 * Type extension for Express Request
 * Adds tenant property to request object
 */
declare module 'express' {
  interface Request {
    tenant?: TenantRecord;
  }
}
