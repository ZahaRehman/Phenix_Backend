import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { TenantRecord } from '@modules/tenant/types/tenant.types';

/**
 * Current Tenant Decorator
 *
 * Extracts tenant from request object (set by TenantGuard).
 *
 * @example
 * ```typescript
 * @Post()
 * async create(@CurrentTenant() tenant: Tenant) {
 *   return this.service.create(tenant.id, dto);
 * }
 * ```
 */
export const CurrentTenant = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): TenantRecord => {
    const request = ctx.switchToHttp().getRequest();
    return request.tenant;
  },
);
