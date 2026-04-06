import { Injectable } from '@nestjs/common';
import { PrismaTenantClientFactory } from '@shared/database/prisma-tenant.factory';

export interface AuditLogData {
  tenantId: string;
  userId?: string;
  action: string;
  resourceType?: string;
  resourceId?: string;
  changes?: Record<string, any>;
  ipAddress?: string;
  correlationId?: string;
}

function serializeForJson(obj: any): any {
  if (obj === null || obj === undefined) {
    return obj;
  }
  if (typeof obj === 'bigint') {
    return obj.toString();
  }
  if (obj instanceof Date) {
    return obj.toISOString();
  }
  if (Array.isArray(obj)) {
    return obj.map(serializeForJson);
  }
  if (typeof obj === 'object') {
    const result: any = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        result[key] = serializeForJson(obj[key]);
      }
    }
    return result;
  }
  return obj;
}

@Injectable()
export class AuditLogRepository {
  async log(data: AuditLogData): Promise<void> {
    const prisma = PrismaTenantClientFactory.getClient();
    const changesJson = data.changes ? JSON.stringify(serializeForJson(data.changes)) : null;
    await prisma.$executeRawUnsafe(
      `INSERT INTO public.audit_logs (tenant_id, user_id, action, resource_type, resource_id, changes, ip_address, correlation_id)
       VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6::jsonb, $7::inet, $8::uuid)`,
      data.tenantId,
      data.userId ?? null,
      data.action,
      data.resourceType ?? null,
      data.resourceId ?? null,
      changesJson,
      data.ipAddress ?? null,
      data.correlationId ?? null,
    );
  }
}
