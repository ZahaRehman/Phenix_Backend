import { Injectable } from '@nestjs/common';
import { PrismaTenantClientFactory } from '@shared/database/prisma-tenant.factory';

export interface SessionRecord {
  id: string;
  userId: string;
  keycloakSessionId?: string | null;
  keycloakRefreshTokenHash?: string | null;
  expiresAt: Date;
  ipAddress?: string | null;
  userAgent?: string | null;
  isActive: boolean;
  lastActivity: Date;
  createdAt: Date;
}

@Injectable()
export class SessionsPrismaRepository {
  async create(
    tenantSlug: string,
    data: {
      userId: string;
      keycloakSessionId?: string;
      keycloakRefreshTokenHash: string;
      expiresAt: Date;
      ipAddress?: string;
      userAgent?: string;
    },
  ): Promise<SessionRecord> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      // Use $executeRawUnsafe for proper INET casting
      const query = `
        INSERT INTO sessions (
          user_id, 
          keycloak_session_id, 
          keycloak_refresh_token_hash, 
          expires_at, 
          ip_address, 
          user_agent
        )
        VALUES (
          $1::UUID, 
          $2, 
          $3, 
          $4::TIMESTAMPTZ, 
          $5::INET, 
          $6
        )
        RETURNING id,
                  user_id as "userId",
                  keycloak_session_id as "keycloakSessionId",
                  keycloak_refresh_token_hash as "keycloakRefreshTokenHash",
                  expires_at as "expiresAt",
                  ip_address as "ipAddress",
                  user_agent as "userAgent",
                  is_active as "isActive",
                  last_activity as "lastActivity",
                  created_at as "createdAt"
      `;

      const rows = (await tx.$queryRawUnsafe(
        query,
        data.userId,
        data.keycloakSessionId ?? null,
        data.keycloakRefreshTokenHash,
        data.expiresAt,
        data.ipAddress ?? null,
        data.userAgent ?? null,
      )) as any[];

      return rows[0] as SessionRecord;
    });
  }

  async findByRefreshTokenHash(
    tenantSlug: string,
    refreshTokenHash: string,
  ): Promise<SessionRecord | null> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               user_id as "userId",
               keycloak_session_id as "keycloakSessionId",
               keycloak_refresh_token_hash as "keycloakRefreshTokenHash",
               expires_at as "expiresAt",
               ip_address as "ipAddress",
               user_agent as "userAgent",
               is_active as "isActive",
               last_activity as "lastActivity",
               created_at as "createdAt"
        FROM sessions
        WHERE keycloak_refresh_token_hash = ${refreshTokenHash}
        LIMIT 1
      `;
      return rows[0] ?? null;
    });
  }

  async findByKeycloakRefreshTokenHash(
    tenantSlug: string,
    keycloakRefreshTokenHash: string,
  ): Promise<SessionRecord | null> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               user_id as "userId",
               keycloak_session_id as "keycloakSessionId",
               keycloak_refresh_token_hash as "keycloakRefreshTokenHash",
               expires_at as "expiresAt",
               ip_address as "ipAddress",
               user_agent as "userAgent",
               is_active as "isActive",
               last_activity as "lastActivity",
               created_at as "createdAt"
        FROM sessions
        WHERE keycloak_refresh_token_hash = ${keycloakRefreshTokenHash}
        LIMIT 1
      `;
      return rows[0] ?? null;
    });
  }

  async update(
    tenantSlug: string,
    sessionId: string,
    data: Partial<{
      keycloakRefreshTokenHash?: string;
      expiresAt?: Date;
      ipAddress?: string;
      userAgent?: string;
      isActive?: boolean;
      lastActivity?: Date;
    }>,
  ): Promise<void> {
    await PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      // Build SET clause with only defined fields
      const setClauses: string[] = [];
      const params: any[] = [];
      let paramIndex = 1;

      if (data.keycloakRefreshTokenHash !== undefined) {
        setClauses.push(`keycloak_refresh_token_hash = $${paramIndex}`);
        params.push(data.keycloakRefreshTokenHash);
        paramIndex++;
      }
      if (data.expiresAt !== undefined) {
        setClauses.push(`expires_at = $${paramIndex}::TIMESTAMPTZ`);
        params.push(data.expiresAt);
        paramIndex++;
      }
      if (data.ipAddress !== undefined) {
        setClauses.push(`ip_address = $${paramIndex}::INET`);
        params.push(data.ipAddress ?? null);
        paramIndex++;
      }
      if (data.userAgent !== undefined) {
        setClauses.push(`user_agent = $${paramIndex}`);
        params.push(data.userAgent ?? null);
        paramIndex++;
      }
      if (data.isActive !== undefined) {
        setClauses.push(`is_active = $${paramIndex}::BOOLEAN`);
        params.push(data.isActive);
        paramIndex++;
      }
      if (data.lastActivity !== undefined) {
        setClauses.push(`last_activity = $${paramIndex}::TIMESTAMPTZ`);
        params.push(data.lastActivity);
        paramIndex++;
      }

      if (setClauses.length === 0) {
        return; // Nothing to update
      }

      // Add sessionId as last parameter
      params.push(sessionId);

      // Use Prisma's $executeRawUnsafe with parameterized query
      await tx.$executeRawUnsafe(
        `UPDATE sessions SET ${setClauses.join(', ')} WHERE id = $${paramIndex}`,
        ...params,
      );
    });
  }

  async deleteSession(tenantSlug: string, sessionId: string): Promise<boolean> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        DELETE FROM sessions WHERE id = ${sessionId} RETURNING id
      `;
      return !!rows[0];
    });
  }
}
