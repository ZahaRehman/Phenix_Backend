import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';

/**
 * Ensures the authenticated principal is authorized to access the requested tenant (X-Tenant-Slug).
 * For Keycloak tokens, we support either:
 * - groups: ["/tenant:{slug}"]
 * - custom claim: tenants: ["{slug}"]
 */
@Injectable()
export class TenantAuthorizationGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const tenantSlug = (
      request.headers['x-tenant-slug'] || request.headers['X-Tenant-Slug']
    )?.toString();
    if (!tenantSlug) {
      throw new UnauthorizedException('Tenant not specified. Provide X-Tenant-Slug header.');
    }

    const user = request.user;
    if (!user || !user['token']) {
      // nest-keycloak-connect sets request.user with access token content
      throw new UnauthorizedException('Authentication required.');
    }

    const token: any = user['token'] || user; // try both shapes
    const groups: string[] = (token.groups as string[]) || [];
    const tenants: string[] = (token.tenants as string[]) || [];

    const hasGroup = groups.some(
      (g) => g === `/tenant:${tenantSlug}` || g === `tenant:${tenantSlug}`,
    );
    const hasTenantClaim = tenants.includes(tenantSlug);

    if (!hasGroup && !hasTenantClaim) {
      throw new UnauthorizedException(`Not authorized for tenant '${tenantSlug}'.`);
    }

    return true;
  }
}
