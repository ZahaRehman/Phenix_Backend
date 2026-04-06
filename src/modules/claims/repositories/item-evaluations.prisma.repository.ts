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

export interface ItemEvaluationRecord {
  id: number | bigint;
  claimItemId: number | bigint;
  evaluationStatus: string;
  evaluationResult: string | null;
  evaluationCriteria: any;
  evaluatorId: string | null;
  evaluatorType: string | null;
  confidenceScore: number | null;
  reasoning: string | null;
  notes: string | null;
  metadata: any;
  createdAt: Date;
  updatedAt: Date | null;
  evaluatedAt: Date | null;
}

@Injectable()
export class ItemEvaluationsPrismaRepository {
  async findByClaimItemIds(
    tenantSlug: string,
    claimItemIds: (number | bigint)[],
  ): Promise<Map<number, ItemEvaluationRecord[]>> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      if (claimItemIds.length === 0) {
        return new Map();
      }

      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               claim_item_id as "claimItemId",
               evaluation_status as "evaluationStatus",
               evaluation_result as "evaluationResult",
               evaluation_criteria as "evaluationCriteria",
               evaluator_id as "evaluatorId",
               evaluator_type as "evaluatorType",
               confidence_score as "confidenceScore",
               reasoning,
               notes,
               metadata,
               created_at as "createdAt",
               updated_at as "updatedAt",
               evaluated_at as "evaluatedAt"
        FROM item_evaluations
        WHERE claim_item_id = ANY(${claimItemIds}::bigint[])
        ORDER BY claim_item_id, created_at DESC
      `;

      const evaluations = rows.map(convertBigIntToNumber) as ItemEvaluationRecord[];
      const evaluationsMap = new Map<number, ItemEvaluationRecord[]>();

      for (const evaluation of evaluations) {
        const claimItemId = Number(evaluation.claimItemId);
        if (!evaluationsMap.has(claimItemId)) {
          evaluationsMap.set(claimItemId, []);
        }
        evaluationsMap.get(claimItemId)!.push(evaluation);
      }

      return evaluationsMap;
    });
  }

  async create(
    tenantSlug: string,
    data: {
      claimItemId: number | bigint;
      evaluationStatus: string;
      evaluationResult?: string | null;
      evaluationCriteria: any;
      evaluatorId?: string | null;
      evaluatorType?: string | null;
      confidenceScore?: number | null;
      reasoning?: string | null;
      notes?: string | null;
      metadata?: any;
    },
  ): Promise<ItemEvaluationRecord> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const criteriaJson = JSON.stringify(data.evaluationCriteria);
      const metadataJson = JSON.stringify(data.metadata || {});
      const evaluatedAt = new Date();

      const rows = (await tx.$queryRawUnsafe(
        `INSERT INTO item_evaluations (
          claim_item_id,
          evaluation_status,
          evaluation_result,
          evaluation_criteria,
          evaluator_id,
          evaluator_type,
          confidence_score,
          reasoning,
          notes,
          metadata,
          evaluated_at
        )
        VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, $9, $10::jsonb, $11)
        RETURNING id,
                  claim_item_id as "claimItemId",
                  evaluation_status as "evaluationStatus",
                  evaluation_result as "evaluationResult",
                  evaluation_criteria as "evaluationCriteria",
                  evaluator_id as "evaluatorId",
                  evaluator_type as "evaluatorType",
                  confidence_score as "confidenceScore",
                  reasoning,
                  notes,
                  metadata,
                  created_at as "createdAt",
                  updated_at as "updatedAt",
                  evaluated_at as "evaluatedAt"`,
        data.claimItemId,
        data.evaluationStatus,
        data.evaluationResult ?? null,
        criteriaJson,
        data.evaluatorId ?? null,
        data.evaluatorType ?? null,
        data.confidenceScore ?? null,
        data.reasoning ?? null,
        data.notes ?? null,
        metadataJson,
        evaluatedAt,
      )) as any[];

      return convertBigIntToNumber(rows[0]) as ItemEvaluationRecord;
    });
  }
}
