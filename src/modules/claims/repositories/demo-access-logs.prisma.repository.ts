import { Injectable } from '@nestjs/common';
import { PrismaTenantClientFactory } from '@shared/database/prisma-tenant.factory';

export interface DemoAccessLogRecord {
  id: number | bigint;
  token: string | null;
  accessedAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
  userId: string | null;
  signedIn: boolean;
}

function convertBigIntToNumber(obj: any): any {
  if (obj === null || obj === undefined) {
    return obj;
  }
  if (typeof obj === 'bigint') {
    return Number(obj);
  }
  if (Array.isArray(obj)) {
    return obj.map(convertBigIntToNumber);
  }
  if (typeof obj === 'object' && obj.constructor === Object) {
    const result: any = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        result[key] = convertBigIntToNumber(obj[key]);
      }
    }
    return result;
  }
  return obj;
}

@Injectable()
export class DemoAccessLogsPrismaRepository {
  async create(
    tenantSlug: string,
    data: {
      token: string | null;
      ipAddress?: string | null;
      userAgent?: string | null;
      userId?: string | null;
      signedIn?: boolean;
    },
  ): Promise<DemoAccessLogRecord> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = (await tx.$queryRawUnsafe(
        `INSERT INTO demo_access_logs (token, ip_address, user_agent, user_id, signed_in)
         VALUES ($1, $2::inet, $3, $4::uuid, $5)
         RETURNING id,
                   token,
                   accessed_at as "accessedAt",
                   ip_address as "ipAddress",
                   user_agent as "userAgent",
                   user_id as "userId",
                   signed_in as "signedIn"`,
        data.token ?? null,
        data.ipAddress ?? null,
        data.userAgent ?? null,
        data.userId ?? null,
        data.signedIn ?? false,
      )) as any[];
      return convertBigIntToNumber(rows[0]) as DemoAccessLogRecord;
    });
  }
}
