import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/**
 * Request Context Type
 */
export interface RequestContext {
  userId?: string;
  correlationId?: string;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Request Context Decorator
 *
 * Extracts request context (correlationId, ipAddress, userAgent)
 * from request object for use in services.
 *
 * @example
 * ```typescript
 * @Post()
 * async create(@RequestContext() context: RequestContext) {
 *   return this.service.create(tenantId, dto, context);
 * }
 * ```
 */
export const RequestContext = createParamDecorator(
  (data: unknown, ctx: ExecutionContext): RequestContext => {
    const request = ctx.switchToHttp().getRequest();

    return {
      correlationId: request.correlationId,
      ipAddress: request.ip || request.connection?.remoteAddress,
      userAgent: request.headers['user-agent'],
      userId: request.user?.id,
    };
  },
);
