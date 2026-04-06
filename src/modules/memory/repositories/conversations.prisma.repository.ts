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

export interface ConversationRecord {
  id: string;
  claimId: string | null;
  elevenlabsConversationId: string | null;
  userName: string | null;
  agentId: string | null;
  status: string;
  startedAt: Date;
  endedAt: Date | null;
  deviceId: string | null;
  summary: string | null;
}

export interface ConversationMessageRecord {
  id: string;
  conversationId: string;
  messageType: string;
  content: string;
  timestampMs: number | null;
  createdAt: Date;
}

@Injectable()
export class ConversationsPrismaRepository {
  /**
   * Create a new conversation
   *
   * @param tenantSlug - Tenant slug
   * @param data - Conversation data
   * @returns Created conversation record
   */
  async create(
    tenantSlug: string,
    data: {
      claimId?: string | null;
      elevenlabsConversationId?: string | null;
      userName?: string | null;
      agentId?: string | null;
      status?: string;
      deviceId?: string | null;
      summary?: string | null;
    },
  ): Promise<ConversationRecord> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = (await tx.$queryRawUnsafe(
        `INSERT INTO conversations (
          id,
          claim_id,
          elevenlabs_conversation_id,
          user_name,
          agent_id,
          status,
          device_id,
          summary,
          started_at
        )
        VALUES (
          uuid_generate_v4(),
          $1,
          $2,
          $3,
          $4,
          $5,
          $6,
          $7,
          NOW()
        )
        RETURNING
          id,
          claim_id as "claimId",
          elevenlabs_conversation_id as "elevenlabsConversationId",
          user_name as "userName",
          agent_id as "agentId",
          status,
          started_at as "startedAt",
          ended_at as "endedAt",
          device_id as "deviceId",
          summary`,
        data.claimId ?? null,
        data.elevenlabsConversationId ?? null,
        data.userName ?? null,
        data.agentId ?? null,
        data.status ?? 'active',
        data.deviceId ?? null,
        data.summary ?? null,
      )) as any[];
      return rows[0];
    });
  }

  /**
   * Find conversation by ID
   *
   * @param tenantSlug - Tenant slug
   * @param id - Conversation ID
   * @returns Conversation record or null
   */
  async findById(tenantSlug: string, id: string): Promise<ConversationRecord | null> {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      return null;
    }
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const query = `SELECT
          id,
          claim_id as "claimId",
          elevenlabs_conversation_id as "elevenlabsConversationId",
          user_name as "userName",
          agent_id as "agentId",
          status,
          started_at as "startedAt",
          ended_at as "endedAt",
          device_id as "deviceId",
          summary
        FROM conversations
        WHERE id = CAST('${id.replace(/'/g, "''")}' AS uuid)
        LIMIT 1`;
      const rows = (await tx.$queryRawUnsafe(query)) as any[];
      return rows[0] ?? null;
    });
  }

  async createMessage(
    tenantSlug: string,
    data: {
      conversationId: string;
      messageType: string;
      content: string;
      timestampMs?: number | null;
    },
  ): Promise<ConversationMessageRecord> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = (await tx.$queryRawUnsafe(
        `INSERT INTO conversation_messages (
          id,
          conversation_id,
          message_type,
          content,
          timestamp_ms
        )
        VALUES (
          uuid_generate_v4(),
          CAST($1 AS uuid),
          $2,
          $3,
          $4
        )
        RETURNING
          id,
          conversation_id as "conversationId",
          message_type as "messageType",
          content,
          timestamp_ms as "timestampMs",
          created_at as "createdAt"`,
        data.conversationId,
        data.messageType,
        data.content,
        data.timestampMs ?? null,
      )) as any[];
      return convertBigIntToNumber(rows[0]) as ConversationMessageRecord;
    });
  }

  /**
   * Get all messages for a conversation
   *
   * @param tenantSlug - Tenant slug
   * @param conversationId - Conversation ID
   * @returns Array of message records
   */
  async getMessages(
    tenantSlug: string,
    conversationId: string,
  ): Promise<ConversationMessageRecord[]> {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(conversationId)) {
      return [];
    }
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = (await tx.$queryRawUnsafe(
        `SELECT
          id,
          conversation_id as "conversationId",
          message_type as "messageType",
          content,
          timestamp_ms as "timestampMs",
          created_at as "createdAt"
        FROM conversation_messages
        WHERE conversation_id = CAST($1 AS uuid)
        ORDER BY created_at ASC`,
        conversationId,
      )) as any[];
      return convertBigIntToNumber(rows) as ConversationMessageRecord[];
    });
  }

  async findMessageById(
    tenantSlug: string,
    messageId: string,
  ): Promise<ConversationMessageRecord | null> {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(messageId)) {
      return null;
    }
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const query = `SELECT
          id,
          conversation_id as "conversationId",
          message_type as "messageType",
          content,
          timestamp_ms as "timestampMs",
          created_at as "createdAt"
        FROM conversation_messages
        WHERE id = CAST('${messageId.replace(/'/g, "''")}' AS uuid)
        LIMIT 1`;
      const rows = (await tx.$queryRawUnsafe(query)) as any[];
      const result = convertBigIntToNumber(rows[0]);
      return result ?? null;
    });
  }

  /**
   * List all conversations for a claim
   *
   * @param tenantSlug - Tenant slug
   * @param claimId - Claim ID
   * @returns Array of conversation records
   */
  async listByClaimId(tenantSlug: string, claimId: string): Promise<ConversationRecord[]> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = (await tx.$queryRawUnsafe(
        `SELECT
          id,
          claim_id as "claimId",
          elevenlabs_conversation_id as "elevenlabsConversationId",
          user_name as "userName",
          agent_id as "agentId",
          status,
          started_at as "startedAt",
          ended_at as "endedAt",
          device_id as "deviceId",
          summary
        FROM conversations
        WHERE claim_id = $1
        ORDER BY started_at ASC`,
        claimId,
      )) as any[];
      return rows.map(convertBigIntToNumber) as ConversationRecord[];
    });
  }

  async findConversationIdsByClaimIds(
    tenantSlug: string,
    claimIds: string[],
  ): Promise<Map<string, { conversationId: string; status: string }>> {
    if (claimIds.length === 0) {
      return new Map();
    }

    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      // Use DISTINCT ON to get the most recent conversation per claim
      const placeholders = claimIds.map((_, i) => `$${i + 1}`).join(', ');
      const query = `SELECT DISTINCT ON (claim_id)
          claim_id as "claimId",
          id::text as "conversationId",
          status
        FROM conversations
        WHERE claim_id IN (${placeholders})
        ORDER BY claim_id, started_at DESC NULLS LAST`;

      const rows = (await tx.$queryRawUnsafe(query, ...claimIds)) as any[];

      const map = new Map<string, { conversationId: string; status: string }>();
      for (const row of rows) {
        if (row.claimId && row.conversationId && row.status) {
          map.set(row.claimId, {
            conversationId: row.conversationId,
            status: row.status,
          });
        }
      }
      return map;
    });
  }

  async update(
    tenantSlug: string,
    id: string,
    data: {
      status?: string;
      summary?: string | null;
      endedAt?: Date | null;
    },
  ): Promise<ConversationRecord> {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new Error('Invalid conversation ID format');
    }
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const updates: string[] = [];
      const values: any[] = [];
      let paramIndex = 1;

      if (data.status !== undefined) {
        updates.push(`status = $${paramIndex}`);
        values.push(data.status);
        paramIndex++;
      }

      if (data.summary !== undefined) {
        updates.push(`summary = $${paramIndex}`);
        values.push(data.summary);
        paramIndex++;
      }

      if (data.endedAt !== undefined) {
        updates.push(`ended_at = $${paramIndex}`);
        values.push(data.endedAt);
        paramIndex++;
      }

      if (updates.length === 0) {
        const existing = await this.findById(tenantSlug, id);
        if (!existing) {
          throw new Error(`Conversation with ID ${id} not found`);
        }
        return existing;
      }

      values.push(id);

      const query = `UPDATE conversations
        SET ${updates.join(', ')}
        WHERE id = CAST($${paramIndex} AS uuid)
        RETURNING
          id,
          claim_id as "claimId",
          elevenlabs_conversation_id as "elevenlabsConversationId",
          user_name as "userName",
          agent_id as "agentId",
          status,
          started_at as "startedAt",
          ended_at as "endedAt",
          device_id as "deviceId",
          summary`;

      const rows = (await tx.$queryRawUnsafe(query, ...values)) as any[];
      const result = convertBigIntToNumber(rows[0]);
      if (!result) {
        throw new Error(`Conversation with ID ${id} not found`);
      }
      return result as ConversationRecord;
    });
  }
}
