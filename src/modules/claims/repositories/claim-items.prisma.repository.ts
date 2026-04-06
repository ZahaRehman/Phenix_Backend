import { Injectable } from '@nestjs/common';
import { PrismaTenantClientFactory } from '@shared/database/prisma-tenant.factory';

export interface ClaimItemRecord {
  id: number | bigint;
  claimId: string;
  itemNumber: number;
  category: string;
  description: string;
  estimatedValue: number | null;
  status: string;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date | null;
}

export interface CreateClaimItemData {
  claimId: string;
  itemNumber: number;
  category: string;
  description: string;
  estimatedValue?: number | null;
  status?: string;
  notes?: string | null;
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
export class ClaimItemsPrismaRepository {
  async create(tenantSlug: string, data: CreateClaimItemData): Promise<ClaimItemRecord> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = (await tx.$queryRawUnsafe(
        `INSERT INTO claim_items (claim_id, item_number, category, description, estimated_value, status, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id,
                   claim_id as "claimId",
                   item_number as "itemNumber",
                   category,
                   description,
                   estimated_value as "estimatedValue",
                   status,
                   notes,
                   created_at as "createdAt",
                   updated_at as "updatedAt"`,
        data.claimId,
        data.itemNumber,
        data.category,
        data.description,
        data.estimatedValue ?? null,
        data.status ?? 'pending',
        data.notes ?? null,
      )) as any[];
      return convertBigIntToNumber(rows[0]) as ClaimItemRecord;
    });
  }

  async createMany(tenantSlug: string, items: CreateClaimItemData[]): Promise<ClaimItemRecord[]> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      if (items.length === 0) {
        return [];
      }

      const values = items
        .map(
          (item, index) =>
            `($${index * 7 + 1}, $${index * 7 + 2}, $${index * 7 + 3}, $${index * 7 + 4}, $${index * 7 + 5}, $${index * 7 + 6}, $${index * 7 + 7})`,
        )
        .join(', ');

      const params: any[] = [];
      items.forEach((item) => {
        params.push(
          item.claimId,
          item.itemNumber,
          item.category,
          item.description,
          item.estimatedValue ?? null,
          item.status ?? 'pending',
          item.notes ?? null,
        );
      });

      const query = `
        INSERT INTO claim_items (claim_id, item_number, category, description, estimated_value, status, notes)
        VALUES ${values}
        RETURNING id,
                  claim_id as "claimId",
                  item_number as "itemNumber",
                  category,
                  description,
                  estimated_value as "estimatedValue",
                  status,
                  notes,
                  created_at as "createdAt",
                  updated_at as "updatedAt"
      `;

      const rows = (await tx.$queryRawUnsafe(query, ...params)) as any[];
      return rows.map(convertBigIntToNumber) as ClaimItemRecord[];
    });
  }

  async findById(tenantSlug: string, id: number): Promise<ClaimItemRecord | null> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               claim_id as "claimId",
               item_number as "itemNumber",
               category,
               description,
               estimated_value as "estimatedValue",
               status,
               notes,
               created_at as "createdAt",
               updated_at as "updatedAt"
        FROM claim_items
        WHERE id = ${id}
        LIMIT 1
      `;
      return rows[0] ? (convertBigIntToNumber(rows[0]) as ClaimItemRecord) : null;
    });
  }

  async findByClaimId(tenantSlug: string, claimId: string): Promise<ClaimItemRecord[]> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               claim_id as "claimId",
               item_number as "itemNumber",
               category,
               description,
               estimated_value as "estimatedValue",
               status,
               notes,
               created_at as "createdAt",
               updated_at as "updatedAt"
        FROM claim_items
        WHERE claim_id = ${claimId}
        ORDER BY item_number ASC
      `;
      return rows.map(convertBigIntToNumber) as ClaimItemRecord[];
    });
  }

  async findByClaimIds(
    tenantSlug: string,
    claimIds: string[],
  ): Promise<Map<string, ClaimItemRecord[]>> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      if (claimIds.length === 0) {
        return new Map();
      }

      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               claim_id as "claimId",
               item_number as "itemNumber",
               category,
               description,
               estimated_value as "estimatedValue",
               status,
               notes,
               created_at as "createdAt",
               updated_at as "updatedAt"
        FROM claim_items
        WHERE claim_id = ANY(${claimIds}::text[])
        ORDER BY claim_id, item_number ASC
      `;

      const items = rows.map(convertBigIntToNumber) as ClaimItemRecord[];
      const itemsMap = new Map<string, ClaimItemRecord[]>();

      for (const item of items) {
        if (!itemsMap.has(item.claimId)) {
          itemsMap.set(item.claimId, []);
        }
        itemsMap.get(item.claimId)!.push(item);
      }

      return itemsMap;
    });
  }
}
