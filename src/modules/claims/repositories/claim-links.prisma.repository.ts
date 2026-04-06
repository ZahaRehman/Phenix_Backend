import { Injectable } from '@nestjs/common';
import { PrismaTenantClientFactory } from '@shared/database/prisma-tenant.factory';

export interface ClaimLinkRecord {
  id: number | bigint;
  claimId: string;
  email: string;
  expiresAt: Date;
  notes: string | null;
  createdAt: Date;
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
export class ClaimLinksPrismaRepository {
  async create(
    tenantSlug: string,
    data: {
      claimId: string;
      email: string;
      expiresAt: Date;
      notes?: string | null;
    },
  ): Promise<ClaimLinkRecord> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = (await tx.$queryRawUnsafe(
        `INSERT INTO claim_links (claim_id, email, expires_at, notes)
         VALUES ($1, $2, $3, $4)
         RETURNING id,
                   claim_id as "claimId",
                   email,
                   expires_at as "expiresAt",
                   notes,
                   created_at as "createdAt"`,
        data.claimId,
        data.email,
        data.expiresAt,
        data.notes ?? null,
      )) as any[];
      return convertBigIntToNumber(rows[0]) as ClaimLinkRecord;
    });
  }

  async findByClaimId(tenantSlug: string, claimId: string): Promise<ClaimLinkRecord | null> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               claim_id as "claimId",
               email,
               expires_at as "expiresAt",
               notes,
               created_at as "createdAt"
        FROM claim_links
        WHERE claim_id = ${claimId}
        LIMIT 1
      `;
      return rows[0] ? (convertBigIntToNumber(rows[0]) as ClaimLinkRecord) : null;
    });
  }

  async markAsUsed(tenantSlug: string, tokenId: number, usedAt: Date): Promise<void> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const existing = await tx.$queryRaw<any[]>`
        SELECT notes
        FROM claim_links
        WHERE id = ${tokenId}
        LIMIT 1
      `;

      const currentNotes = existing[0]?.notes ? JSON.parse(existing[0].notes) : {};
      const updatedNotes = {
        ...currentNotes,
        used: true,
        usedAt: usedAt.toISOString(),
      };

      await tx.$executeRawUnsafe(
        `UPDATE claim_links
         SET notes = $1
         WHERE id = $2`,
        JSON.stringify(updatedNotes),
        tokenId,
      );
    });
  }
}
