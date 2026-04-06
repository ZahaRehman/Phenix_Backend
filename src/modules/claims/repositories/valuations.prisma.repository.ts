import { Injectable } from '@nestjs/common';
import { PrismaTenantClientFactory } from '@shared/database/prisma-tenant.factory';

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

export interface ValuationRecord {
  id: number | bigint;
  claimItemId: number | bigint;
  amount: number | null;
  status: string;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date | null;
}

@Injectable()
export class ValuationsPrismaRepository {
  async findByClaimItemIds(
    tenantSlug: string,
    claimItemIds: (number | bigint)[],
  ): Promise<Map<number, ValuationRecord[]>> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      if (claimItemIds.length === 0) {
        return new Map();
      }

      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               claim_item_id as "claimItemId",
               amount,
               status,
               notes,
               created_at as "createdAt",
               updated_at as "updatedAt"
        FROM valuations
        WHERE claim_item_id = ANY(${claimItemIds}::bigint[])
        ORDER BY claim_item_id, created_at DESC
      `;

      const valuations = rows.map(convertBigIntToNumber) as ValuationRecord[];
      const valuationsMap = new Map<number, ValuationRecord[]>();

      for (const valuation of valuations) {
        const claimItemId = Number(valuation.claimItemId);
        if (!valuationsMap.has(claimItemId)) {
          valuationsMap.set(claimItemId, []);
        }
        valuationsMap.get(claimItemId)!.push(valuation);
      }

      return valuationsMap;
    });
  }
}
