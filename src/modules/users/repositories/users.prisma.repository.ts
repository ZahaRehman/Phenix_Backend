import { Injectable } from '@nestjs/common';
import { PrismaTenantClientFactory } from '@shared/database/prisma-tenant.factory';

export interface UserRecord {
  id: string;
  email: string;
  passwordHash?: string | null;
  keycloakId?: string | null;
  metadata?: any;
  createdAt: Date;
  updatedAt: Date | null;
  deletedAt?: Date | null;
}

@Injectable()
export class UsersPrismaRepository {
  async findByEmail(tenantSlug: string, email: string): Promise<UserRecord | null> {
    const normalized = email.toLowerCase().trim();
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               email,
               password_hash as "passwordHash",
               keycloak_id as "keycloakId",
               metadata,
               created_at as "createdAt",
               updated_at as "updatedAt",
               deleted_at as "deletedAt"
        FROM users
        WHERE email = ${normalized}
        LIMIT 1
      `;
      return rows[0] ?? null;
    });
  }

  async findByKeycloakId(tenantSlug: string, keycloakId: string): Promise<UserRecord | null> {
    // search_path is already set by withTenant, so we can query users directly
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               email,
               password_hash as "passwordHash",
               keycloak_id as "keycloakId",
               metadata,
               created_at as "createdAt",
               updated_at as "updatedAt",
               deleted_at as "deletedAt"
        FROM users
        WHERE keycloak_id = ${keycloakId}
        LIMIT 1
      `;
      return rows[0] ?? null;
    });
  }

  async findById(tenantSlug: string, userId: string): Promise<UserRecord | null> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               email,
               password_hash as "passwordHash",
               keycloak_id as "keycloakId",
               metadata,
               created_at as "createdAt",
               updated_at as "updatedAt",
               deleted_at as "deletedAt"
        FROM users
        WHERE id = ${userId}
        LIMIT 1
      `;
      return rows[0] ?? null;
    });
  }

  async emailExists(tenantSlug: string, email: string): Promise<boolean> {
    const normalized = email.toLowerCase().trim();
    // search_path is already set by withTenant, so we can query users directly
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = (await tx.$queryRaw<any[]>`
        SELECT 1 FROM users WHERE email = ${normalized} LIMIT 1
      `) as Array<{ '?column?': number }>;
      return !!rows[0];
    });
  }

  async create(
    tenantSlug: string,
    data: {
      email: string;
      passwordHash?: string | null;
      keycloakId?: string | null;
      metadata?: any;
    },
  ): Promise<UserRecord> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        INSERT INTO users (email, password_hash, keycloak_id, metadata)
        VALUES (${data.email}, ${data.passwordHash ?? null}, ${data.keycloakId ?? null}, ${data.metadata ?? {}})
        RETURNING id,
                  email,
                  password_hash as "passwordHash",
                  keycloak_id as "keycloakId",
                  metadata,
                  created_at as "createdAt",
                  updated_at as "updatedAt",
                  deleted_at as "deletedAt"
      `;
      return rows[0] as UserRecord;
    });
  }
}
