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

export interface EvidenceRecord {
  id: number | bigint;
  claimItemId: number | bigint;
  evidenceType: string | null;
  filePath: string | null;
  gcsUrl: string | null;
  vertexAiDocId: string | null;
  auditStatus: string;
  auditResult: any | null;
  metadata: any;
  auditTimestamp: Date | null;
  signedUrl: string | null;
  signedUrlExpiresAt: Date | null;
  createdAt: Date;
}

export interface CreateEvidenceData {
  claimItemId: number | bigint;
  evidenceType: string | null;
  filePath: string | null;
  gcsUrl: string | null;
  vertexAiDocId?: string | null;
  auditStatus?: string;
  auditResult?: any | null;
  auditTimestamp?: Date | null;
  metadata?: any;
  signedUrl?: string | null;
  signedUrlExpiresAt?: Date | null;
}

@Injectable()
export class EvidencePrismaRepository {
  async findById(tenantSlug: string, id: number): Promise<EvidenceRecord | null> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               claim_item_id as "claimItemId",
               evidence_type as "evidenceType",
               file_path as "filePath",
               gcs_url as "gcsUrl",
               vertex_ai_doc_id as "vertexAiDocId",
               audit_status as "auditStatus",
               audit_result as "auditResult",
               metadata,
               audit_timestamp as "auditTimestamp",
               signed_url as "signedUrl",
               signed_url_expires_at as "signedUrlExpiresAt",
               created_at as "createdAt"
        FROM evidence
        WHERE id = ${id}
        LIMIT 1
      `;
      return rows[0] ? (convertBigIntToNumber(rows[0]) as EvidenceRecord) : null;
    });
  }

  async findByClaimItemId(tenantSlug: string, claimItemId: number): Promise<EvidenceRecord[]> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               claim_item_id as "claimItemId",
               evidence_type as "evidenceType",
               file_path as "filePath",
               gcs_url as "gcsUrl",
               vertex_ai_doc_id as "vertexAiDocId",
               audit_status as "auditStatus",
               audit_result as "auditResult",
               metadata,
               audit_timestamp as "auditTimestamp",
               signed_url as "signedUrl",
               signed_url_expires_at as "signedUrlExpiresAt",
               created_at as "createdAt"
        FROM evidence
        WHERE claim_item_id = ${claimItemId}
        ORDER BY created_at ASC
      `;
      return rows.map(convertBigIntToNumber) as EvidenceRecord[];
    });
  }

  async findByClaimItemIds(
    tenantSlug: string,
    claimItemIds: (number | bigint)[],
  ): Promise<Map<number, EvidenceRecord[]>> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      if (claimItemIds.length === 0) {
        return new Map();
      }

      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               claim_item_id as "claimItemId",
               evidence_type as "evidenceType",
               file_path as "filePath",
               gcs_url as "gcsUrl",
               vertex_ai_doc_id as "vertexAiDocId",
               audit_status as "auditStatus",
               audit_result as "auditResult",
               metadata,
               audit_timestamp as "auditTimestamp",
               signed_url as "signedUrl",
               signed_url_expires_at as "signedUrlExpiresAt",
               created_at as "createdAt"
        FROM evidence
        WHERE claim_item_id = ANY(${claimItemIds}::bigint[])
        ORDER BY claim_item_id, created_at ASC
      `;

      const evidenceList = rows.map(convertBigIntToNumber) as EvidenceRecord[];
      const evidenceMap = new Map<number, EvidenceRecord[]>();

      for (const evidence of evidenceList) {
        const claimItemId = Number(evidence.claimItemId);
        if (!evidenceMap.has(claimItemId)) {
          evidenceMap.set(claimItemId, []);
        }
        evidenceMap.get(claimItemId)!.push(evidence);
      }

      return evidenceMap;
    });
  }

  async create(tenantSlug: string, data: CreateEvidenceData): Promise<EvidenceRecord> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const metadataJson = JSON.stringify(data.metadata || {});
      const auditResultJson = data.auditResult ? JSON.stringify(data.auditResult) : null;

      const rows = (await tx.$queryRawUnsafe(
        `INSERT INTO evidence (claim_item_id, evidence_type, file_path, gcs_url, vertex_ai_doc_id, audit_status, audit_result, metadata, signed_url, signed_url_expires_at)
         VALUES ($1, $2, $3, $4, $5::uuid, $6, $7::jsonb, $8::jsonb, $9, $10)
         RETURNING id,
                   claim_item_id as "claimItemId",
                   evidence_type as "evidenceType",
                   file_path as "filePath",
                   gcs_url as "gcsUrl",
                   vertex_ai_doc_id as "vertexAiDocId",
                   audit_status as "auditStatus",
                   audit_result as "auditResult",
                   metadata,
                   audit_timestamp as "auditTimestamp",
                   signed_url as "signedUrl",
                   signed_url_expires_at as "signedUrlExpiresAt",
                   created_at as "createdAt"`,
        data.claimItemId,
        data.evidenceType ?? null,
        data.filePath ?? null,
        data.gcsUrl ?? null,
        data.vertexAiDocId ?? null,
        data.auditStatus ?? 'pending',
        auditResultJson,
        metadataJson,
        data.signedUrl ?? null,
        data.signedUrlExpiresAt ?? null,
      )) as any[];

      return convertBigIntToNumber(rows[0]) as EvidenceRecord;
    });
  }

  async update(
    tenantSlug: string,
    id: number,
    data: Partial<CreateEvidenceData>,
  ): Promise<EvidenceRecord> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const updates: string[] = [];
      const params: any[] = [];
      let paramIndex = 1;

      if (data.evidenceType !== undefined) {
        updates.push(`evidence_type = $${paramIndex}`);
        params.push(data.evidenceType);
        paramIndex++;
      }

      if (data.filePath !== undefined) {
        updates.push(`file_path = $${paramIndex}`);
        params.push(data.filePath);
        paramIndex++;
      }

      if (data.gcsUrl !== undefined) {
        updates.push(`gcs_url = $${paramIndex}`);
        params.push(data.gcsUrl);
        paramIndex++;
      }

      if (data.vertexAiDocId !== undefined) {
        updates.push(`vertex_ai_doc_id = $${paramIndex}::uuid`);
        params.push(data.vertexAiDocId);
        paramIndex++;
      }

      if (data.auditStatus !== undefined) {
        updates.push(`audit_status = $${paramIndex}`);
        params.push(data.auditStatus);
        paramIndex++;
      }

      if (data.auditResult !== undefined) {
        updates.push(`audit_result = $${paramIndex}::jsonb`);
        params.push(data.auditResult ? JSON.stringify(data.auditResult) : null);
        paramIndex++;
      }

      if (data.auditTimestamp !== undefined) {
        updates.push(`audit_timestamp = $${paramIndex}`);
        params.push(data.auditTimestamp);
        paramIndex++;
      }

      if (data.metadata !== undefined) {
        updates.push(`metadata = $${paramIndex}::jsonb`);
        params.push(JSON.stringify(data.metadata || {}));
        paramIndex++;
      }

      if (data.signedUrl !== undefined) {
        updates.push(`signed_url = $${paramIndex}`);
        params.push(data.signedUrl);
        paramIndex++;
      }

      if (data.signedUrlExpiresAt !== undefined) {
        updates.push(`signed_url_expires_at = $${paramIndex}`);
        params.push(data.signedUrlExpiresAt);
        paramIndex++;
      }

      if (updates.length === 0) {
        const existing = await this.findById(tenantSlug, id);
        if (!existing) {
          throw new Error(`Evidence with ID ${id} not found`);
        }
        return existing;
      }

      params.push(id);

      const query = `
        UPDATE evidence
        SET ${updates.join(', ')}
        WHERE id = $${paramIndex}
        RETURNING id,
                  claim_item_id as "claimItemId",
                  evidence_type as "evidenceType",
                  file_path as "filePath",
                  gcs_url as "gcsUrl",
                  vertex_ai_doc_id as "vertexAiDocId",
                  audit_status as "auditStatus",
                  audit_result as "auditResult",
                  metadata,
                  audit_timestamp as "auditTimestamp",
                  signed_url as "signedUrl",
                  signed_url_expires_at as "signedUrlExpiresAt",
                  created_at as "createdAt"
      `;

      const rows = (await tx.$queryRawUnsafe(query, ...params)) as any[];
      return convertBigIntToNumber(rows[0]) as EvidenceRecord;
    });
  }

  async updateSignedUrl(
    tenantSlug: string,
    id: number,
    signedUrl: string,
    expiresAt: Date,
  ): Promise<EvidenceRecord> {
    return this.update(tenantSlug, id, {
      signedUrl,
      signedUrlExpiresAt: expiresAt,
    });
  }

  async updateAuditStatus(
    tenantSlug: string,
    id: number,
    status: string,
    result: any,
  ): Promise<EvidenceRecord> {
    return this.update(tenantSlug, id, {
      auditStatus: status,
      auditResult: result,
    });
  }

  async delete(tenantSlug: string, id: number): Promise<void> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      await tx.$executeRawUnsafe(`DELETE FROM evidence WHERE id = $1`, id);
    });
  }
}
