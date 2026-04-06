import { Injectable } from '@nestjs/common';
import { PrismaTenantClientFactory } from '@shared/database/prisma-tenant.factory';

export interface ConversationRecord {
  id: number;
  claimId: string | null;
  userName: string | null;
  agentId: string | null;
  status: string;
  summary: string | null;
  deviceId: string | null;
  startedAt: Date | null;
  endedAt: Date | null;
  elevenlabsConversationId: string | null;
  createdAt: Date;
}

@Injectable()
export class ConversationsPrismaRepository {
  async findById(tenantSlug: string, id: number): Promise<ConversationRecord | null> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               claim_id as "claimId",
               user_name as "userName",
               agent_id as "agentId",
               status,
               summary,
               device_id as "deviceId",
               started_at as "startedAt",
               ended_at as "endedAt",
               elevenlabs_conversation_id as "elevenlabsConversationId",
               created_at as "createdAt"
        FROM conversations
        WHERE id = ${id}
        LIMIT 1
      `;
      return rows[0] ?? null;
    });
  }

  async listByClaimId(tenantSlug: string, claimId: string): Promise<ConversationRecord[]> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               claim_id as "claimId",
               user_name as "userName",
               agent_id as "agentId",
               status,
               summary,
               device_id as "deviceId",
               started_at as "startedAt",
               ended_at as "endedAt",
               elevenlabs_conversation_id as "elevenlabsConversationId",
               created_at as "createdAt"
        FROM conversations
        WHERE claim_id = ${claimId}
        ORDER BY created_at ASC
      `;
      return rows as ConversationRecord[];
    });
  }

  async findConversationIdsByClaimIds(
    tenantSlug: string,
    claimIds: string[],
  ): Promise<Map<string, string>> {
    if (claimIds.length === 0) {
      return new Map();
    }

    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      // Use DISTINCT ON to get the most recent conversation per claim
      const rows = await tx.$queryRaw<any[]>`
        SELECT DISTINCT ON (claim_id)
               claim_id as "claimId",
               id::text as "conversationId"
        FROM conversations
        WHERE claim_id = ANY(${claimIds}::text[])
        ORDER BY claim_id, started_at DESC NULLS LAST, created_at DESC
      `;

      const map = new Map<string, string>();
      for (const row of rows) {
        if (row.claimId && row.conversationId) {
          map.set(row.claimId, row.conversationId);
        }
      }
      return map;
    });
  }
}
