import { Injectable } from '@nestjs/common';
import { PrismaTenantClientFactory } from '@shared/database/prisma-tenant.factory';
import { PaginationQueryBuilder, FilterCondition, SortConfig } from '@shared/pagination';

export interface ClaimRecord {
  id: number | bigint;
  claimId: string;
  userId: string | null;
  claimantName: string | null;
  claimantEmail: string | null;
  insurerName: string | null;
  policyNumber: string | null;
  status: string;
  summary: string | null;

  // Claim Details
  claimDescription: string | null;
  numberOfClaimItems: number | null;
  excess: number | null;
  perItemLimit: number | null;
  policyLimit: number | null;
  delegatedAuthority: boolean | null;

  // Insured Person
  insuredFirstName: string | null;
  insuredLastName: string | null;

  // Contact Person
  contactFirstName: string | null;
  contactLastName: string | null;
  relationshipToInsured: string | null;
  contactEmail: string | null;
  contactMobile: string | null;
  contactHomePhone: string | null;
  preferredContact: string | null;
  brokerage: string | null;

  isDemo: boolean | null;
  createdAt: Date;
  updatedAt: Date | null;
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
export class ClaimsPrismaRepository {
  async findByClaimId<T = ClaimRecord>(tenantSlug: string, claimId: string): Promise<T | null> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               claim_id as "claimId",
               user_id as "userId",
               claimant_name as "claimantName",
               claimant_email as "claimantEmail",
               insurer_name as "insurerName",
               policy_number as "policyNumber",
               status,
               summary,
               claim_description as "claimDescription",
               number_of_claim_items as "numberOfClaimItems",
               excess,
               per_item_limit as "perItemLimit",
               policy_limit as "policyLimit",
               delegated_authority as "delegatedAuthority",
               insured_first_name as "insuredFirstName",
               insured_last_name as "insuredLastName",
               contact_first_name as "contactFirstName",
               contact_last_name as "contactLastName",
               relationship_to_insured as "relationshipToInsured",
               contact_email as "contactEmail",
               contact_mobile as "contactMobile",
               contact_home_phone as "contactHomePhone",
               preferred_contact as "preferredContact",
               brokerage,
               is_demo as "isDemo",
               created_at as "createdAt",
               updated_at as "updatedAt"
        FROM claims
        WHERE claim_id = ${claimId}
        LIMIT 1
      `;
      return rows[0] ? (convertBigIntToNumber(rows[0]) as T) : null;
    });
  }

  async findByPolicyNumber<T = ClaimRecord>(
    tenantSlug: string,
    policyNumber: string,
  ): Promise<T | null> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               claim_id as "claimId",
               user_id as "userId",
               claimant_name as "claimantName",
               claimant_email as "claimantEmail",
               insurer_name as "insurerName",
               policy_number as "policyNumber",
               status,
               summary,
               claim_description as "claimDescription",
               number_of_claim_items as "numberOfClaimItems",
               excess,
               per_item_limit as "perItemLimit",
               policy_limit as "policyLimit",
               delegated_authority as "delegatedAuthority",
               insured_first_name as "insuredFirstName",
               insured_last_name as "insuredLastName",
               contact_first_name as "contactFirstName",
               contact_last_name as "contactLastName",
               relationship_to_insured as "relationshipToInsured",
               contact_email as "contactEmail",
               contact_mobile as "contactMobile",
               contact_home_phone as "contactHomePhone",
               preferred_contact as "preferredContact",
               brokerage,
               is_demo as "isDemo",
               created_at as "createdAt",
               updated_at as "updatedAt"
        FROM claims
        WHERE policy_number = ${policyNumber}
        LIMIT 1
      `;
      return rows[0] ? (convertBigIntToNumber(rows[0]) as T) : null;
    });
  }

  async create(tenantSlug: string, data: Partial<ClaimRecord>): Promise<ClaimRecord> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = (await tx.$queryRawUnsafe(
        `INSERT INTO claims (
          claim_id, user_id, claimant_name, claimant_email, insurer_name, policy_number, status, summary,
          claim_description, number_of_claim_items, excess, per_item_limit, policy_limit, delegated_authority,
          insured_first_name, insured_last_name,
          contact_first_name, contact_last_name, relationship_to_insured, contact_email, contact_mobile, contact_home_phone, preferred_contact, brokerage,
          is_demo
        )
         VALUES ($1, $2::uuid, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25)
         RETURNING id,
                   claim_id as "claimId",
                   user_id as "userId",
                   claimant_name as "claimantName",
                   claimant_email as "claimantEmail",
                   insurer_name as "insurerName",
                   policy_number as "policyNumber",
                   status,
                   summary,
                   claim_description as "claimDescription",
                   number_of_claim_items as "numberOfClaimItems",
                   excess,
                   per_item_limit as "perItemLimit",
                   policy_limit as "policyLimit",
                   delegated_authority as "delegatedAuthority",
                   insured_first_name as "insuredFirstName",
                   insured_last_name as "insuredLastName",
                   contact_first_name as "contactFirstName",
                   contact_last_name as "contactLastName",
                   relationship_to_insured as "relationshipToInsured",
                   contact_email as "contactEmail",
                   contact_mobile as "contactMobile",
                   contact_home_phone as "contactHomePhone",
                   preferred_contact as "preferredContact",
                   brokerage,
                   is_demo as "isDemo",
                   created_at as "createdAt",
                   updated_at as "updatedAt"`,
        data.claimId,
        data.userId ?? null,
        data.claimantName ?? null,
        data.claimantEmail ?? null,
        data.insurerName ?? null,
        data.policyNumber ?? null,
        data.status ?? 'ongoing',
        data.summary ?? null,
        data.claimDescription ?? null,
        data.numberOfClaimItems ?? null,
        data.excess ?? null,
        data.perItemLimit ?? null,
        data.policyLimit ?? null,
        data.delegatedAuthority ?? false,
        data.insuredFirstName ?? null,
        data.insuredLastName ?? null,
        data.contactFirstName ?? null,
        data.contactLastName ?? null,
        data.relationshipToInsured ?? null,
        data.contactEmail ?? null,
        data.contactMobile ?? null,
        data.contactHomePhone ?? null,
        data.preferredContact ?? null,
        data.brokerage ?? null,
        data.isDemo ?? false,
      )) as any[];
      return convertBigIntToNumber(rows[0]) as ClaimRecord;
    });
  }

  async updateStatus(tenantSlug: string, claimId: string, status: string): Promise<ClaimRecord> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        UPDATE claims
        SET status = ${status}, updated_at = now()
        WHERE claim_id = ${claimId}
        RETURNING id,
                  claim_id as "claimId",
                  user_id as "userId",
                  claimant_name as "claimantName",
                  claimant_email as "claimantEmail",
                  insurer_name as "insurerName",
                  policy_number as "policyNumber",
                  status,
                  summary,
                  claim_description as "claimDescription",
                  number_of_claim_items as "numberOfClaimItems",
                  excess as "excess",
                  per_item_limit as "perItemLimit",
                  policy_limit as "policyLimit",
                  delegated_authority as "delegatedAuthority",
                  insured_first_name as "insuredFirstName",
                  insured_last_name as "insuredLastName",
                  contact_first_name as "contactFirstName",
                  contact_last_name as "contactLastName",
                  relationship_to_insured as "relationshipToInsured",
                  contact_email as "contactEmail",
                  contact_mobile as "contactMobile",
                  contact_home_phone as "contactHomePhone",
                  preferred_contact as "preferredContact",
                  brokerage as "brokerage",
                  is_demo as "isDemo",
                  created_at as "createdAt",
                  updated_at as "updatedAt"
      `;
      return convertBigIntToNumber(rows[0]) as ClaimRecord;
    });
  }

  async update(
    tenantSlug: string,
    claimId: string,
    data: Partial<ClaimRecord>,
  ): Promise<ClaimRecord> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const existingRows = await tx.$queryRaw<any[]>`
        SELECT id,
               claim_id as "claimId",
               user_id as "userId",
               claimant_name as "claimantName",
               claimant_email as "claimantEmail",
               insurer_name as "insurerName",
               policy_number as "policyNumber",
               status,
               summary,
               claim_description as "claimDescription",
               number_of_claim_items as "numberOfClaimItems",
               excess as "excess",
               per_item_limit as "perItemLimit",
               policy_limit as "policyLimit",
               delegated_authority as "delegatedAuthority",
               insured_first_name as "insuredFirstName",
               insured_last_name as "insuredLastName",
               contact_first_name as "contactFirstName",
               contact_last_name as "contactLastName",
               relationship_to_insured as "relationshipToInsured",
               contact_email as "contactEmail",
               contact_mobile as "contactMobile",
               contact_home_phone as "contactHomePhone",
               preferred_contact as "preferredContact",
               brokerage as "brokerage",
               is_demo as "isDemo",
               created_at as "createdAt",
               updated_at as "updatedAt"
        FROM claims
        WHERE claim_id = ${claimId}
        LIMIT 1
      `;

      const existingRaw = existingRows[0] ?? null;
      if (!existingRaw) {
        throw new Error(`Claim with ID ${claimId} not found`);
      }
      const existing = convertBigIntToNumber(existingRaw) as ClaimRecord;

      const claimantName =
        data.claimantName !== undefined ? data.claimantName : existing.claimantName;
      const claimantEmail =
        data.claimantEmail !== undefined ? data.claimantEmail : existing.claimantEmail;
      const insurerName = data.insurerName !== undefined ? data.insurerName : existing.insurerName;
      const policyNumber =
        data.policyNumber !== undefined ? data.policyNumber : existing.policyNumber;
      const status = data.status !== undefined ? data.status : existing.status;
      const summary = data.summary !== undefined ? data.summary : existing.summary;

      const claimDescription =
        data.claimDescription !== undefined ? data.claimDescription : existing.claimDescription;
      const numberOfClaimItems =
        data.numberOfClaimItems !== undefined
          ? data.numberOfClaimItems
          : existing.numberOfClaimItems;
      const excess = data.excess !== undefined ? data.excess : existing.excess;
      const perItemLimit =
        data.perItemLimit !== undefined ? data.perItemLimit : existing.perItemLimit;
      const policyLimit = data.policyLimit !== undefined ? data.policyLimit : existing.policyLimit;
      const delegatedAuthority =
        data.delegatedAuthority !== undefined
          ? data.delegatedAuthority
          : existing.delegatedAuthority;

      const insuredFirstName =
        data.insuredFirstName !== undefined ? data.insuredFirstName : existing.insuredFirstName;
      const insuredLastName =
        data.insuredLastName !== undefined ? data.insuredLastName : existing.insuredLastName;

      const contactFirstName =
        data.contactFirstName !== undefined ? data.contactFirstName : existing.contactFirstName;
      const contactLastName =
        data.contactLastName !== undefined ? data.contactLastName : existing.contactLastName;
      const relationshipToInsured =
        data.relationshipToInsured !== undefined
          ? data.relationshipToInsured
          : existing.relationshipToInsured;
      const contactEmail =
        data.contactEmail !== undefined ? data.contactEmail : existing.contactEmail;
      const contactMobile =
        data.contactMobile !== undefined ? data.contactMobile : existing.contactMobile;
      const contactHomePhone =
        data.contactHomePhone !== undefined ? data.contactHomePhone : existing.contactHomePhone;
      const preferredContact =
        data.preferredContact !== undefined ? data.preferredContact : existing.preferredContact;
      const brokerage = data.brokerage !== undefined ? data.brokerage : existing.brokerage;

      const isDemo = data.isDemo !== undefined ? data.isDemo : existing.isDemo;

      const rows = (await tx.$queryRawUnsafe(
        `UPDATE claims
         SET claimant_name = $1,
             claimant_email = $2,
             insurer_name = $3,
             policy_number = $4,
             status = $5,
             summary = $6,
             is_demo = $7,
             claim_description = $8,
             number_of_claim_items = $9,
             excess = $10,
             per_item_limit = $11,
             policy_limit = $12,
             delegated_authority = $13,
             insured_first_name = $14,
             insured_last_name = $15,
             contact_first_name = $16,
             contact_last_name = $17,
             relationship_to_insured = $18,
             contact_email = $19,
             contact_mobile = $20,
             contact_home_phone = $21,
             preferred_contact = $22,
             brokerage = $23,
             updated_at = now()
         WHERE claim_id = $24
         RETURNING id,
                   claim_id as "claimId",
                   user_id as "userId",
                   claimant_name as "claimantName",
                   claimant_email as "claimantEmail",
                   insurer_name as "insurerName",
                   policy_number as "policyNumber",
                   status,
                   summary,
                   claim_description as "claimDescription",
                   number_of_claim_items as "numberOfClaimItems",
                   excess as "excess",
                   per_item_limit as "perItemLimit",
                   policy_limit as "policyLimit",
                   delegated_authority as "delegatedAuthority",
                   insured_first_name as "insuredFirstName",
                   insured_last_name as "insuredLastName",
                   contact_first_name as "contactFirstName",
                   contact_last_name as "contactLastName",
                   relationship_to_insured as "relationshipToInsured",
                   contact_email as "contactEmail",
                   contact_mobile as "contactMobile",
                   contact_home_phone as "contactHomePhone",
                   preferred_contact as "preferredContact",
                   brokerage as "brokerage",
                   is_demo as "isDemo",
                   created_at as "createdAt",
                   updated_at as "updatedAt"`,
        claimantName,
        claimantEmail,
        insurerName,
        policyNumber,
        status,
        summary,
        isDemo ?? false,
        claimDescription,
        numberOfClaimItems,
        excess,
        perItemLimit,
        policyLimit,
        delegatedAuthority,
        insuredFirstName,
        insuredLastName,
        contactFirstName,
        contactLastName,
        relationshipToInsured,
        contactEmail,
        contactMobile,
        contactHomePhone,
        preferredContact,
        brokerage,
        claimId,
      )) as any[];
      return convertBigIntToNumber(rows[0]) as ClaimRecord;
    });
  }

  async getNextClaimSequence(tenantSlug: string, year: number): Promise<number> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        SELECT MAX(CAST(SUBSTRING(claim_id FROM 'PHX-\\d{4}-(\\d+)') AS INTEGER)) as max_seq
        FROM claims
        WHERE claim_id LIKE ${`PHX-${year}-%`}
      `;
      const maxSeqRaw = rows[0]?.max_seq ?? 0;
      const maxSeq = typeof maxSeqRaw === 'bigint' ? Number(maxSeqRaw) : (maxSeqRaw ?? 0);
      return maxSeq + 1;
    });
  }

  async findAll(
    tenantSlug: string,
    options: {
      page?: number;
      limit?: number;
      status?: string;
      claimId?: string;
      insurerName?: string;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    },
  ): Promise<{ claims: ClaimRecord[]; total: number }> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const builder = new PaginationQueryBuilder();

      const filters: FilterCondition[] = [];
      if (options.status) {
        filters.push({ field: 'status', operator: '=', value: options.status });
      }
      if (options.claimId) {
        filters.push({
          field: 'claim_id',
          operator: 'LIKE',
          value: options.claimId,
          caseSensitive: true,
        });
      }
      if (options.insurerName) {
        filters.push({ field: 'insurer_name', operator: 'ILIKE', value: options.insurerName });
      }

      const sortColumnMap: Record<string, string> = {
        createdAt: 'created_at',
        updatedAt: 'updated_at',
        claimId: 'claim_id',
        status: 'status',
        insurerName: 'insurer_name',
      };

      const sort: SortConfig | undefined = options.sortBy
        ? {
            field: options.sortBy,
            order: options.sortOrder || 'desc',
            columnMap: sortColumnMap,
          }
        : undefined;

      const result = await builder.execute<ClaimRecord>(tx, {
        tableName: 'claims',
        selectFields: [
          'id',
          'claim_id as "claimId"',
          'user_id as "userId"',
          'claimant_name as "claimantName"',
          'claimant_email as "claimantEmail"',
          'insurer_name as "insurerName"',
          'policy_number as "policyNumber"',
          'status',
          'summary',
          'claim_description as "claimDescription"',
          'number_of_claim_items as "numberOfClaimItems"',
          'excess as "excess"',
          'per_item_limit as "perItemLimit"',
          'policy_limit as "policyLimit"',
          'delegated_authority as "delegatedAuthority"',
          'insured_first_name as "insuredFirstName"',
          'insured_last_name as "insuredLastName"',
          'contact_first_name as "contactFirstName"',
          'contact_last_name as "contactLastName"',
          'relationship_to_insured as "relationshipToInsured"',
          'contact_email as "contactEmail"',
          'contact_mobile as "contactMobile"',
          'contact_home_phone as "contactHomePhone"',
          'preferred_contact as "preferredContact"',
          'brokerage as "brokerage"',
          'is_demo as "isDemo"',
          'created_at as "createdAt"',
          'updated_at as "updatedAt"',
        ],
        filters,
        sort,
        page: options.page,
        limit: options.limit,
        defaultSort: {
          field: 'createdAt',
          order: 'desc',
          columnMap: sortColumnMap,
        },
      });

      return {
        claims: result.data.map(convertBigIntToNumber) as ClaimRecord[],
        total: result.total,
      };
    });
  }

  async addTimelineEntry(
    tenantSlug: string,
    claimId: string,
    eventType: string,
    description: string | null,
    actorId: string | null,
    actorType: 'user' | 'agent' | 'system',
    metadata: any = {},
  ): Promise<void> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const metadataJson = JSON.stringify(metadata);
      await tx.$executeRawUnsafe(
        `INSERT INTO claim_timeline (claim_id, event_type, description, actor_id, actor_type, metadata)
         VALUES ($1, $2, $3, $4::uuid, $5, $6::jsonb)`,
        claimId,
        eventType,
        description ?? null,
        actorId ?? null,
        actorType,
        metadataJson,
      );
    });
  }

  async getTimelineByClaimId(tenantSlug: string, claimId: string): Promise<any[]> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               claim_id as "claimId",
               event_type as "eventType",
               description,
               timestamp,
               actor_id as "actorId",
               actor_type as "actorType",
               metadata
        FROM claim_timeline
        WHERE claim_id = ${claimId}
        ORDER BY timestamp DESC
      `;
      return rows.map(convertBigIntToNumber);
    });
  }
}
