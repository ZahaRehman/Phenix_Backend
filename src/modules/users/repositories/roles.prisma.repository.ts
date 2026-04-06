import { Injectable } from '@nestjs/common';
import { PrismaTenantClientFactory } from '@shared/database/prisma-tenant.factory';

export interface RoleRecord {
  id: string;
  name: string;
  description?: string | null;
  createdAt: Date;
  updatedAt: Date | null;
}

export interface UserRoleRecord {
  id: string;
  userId: string;
  roleId: string;
  createdAt: Date;
}

@Injectable()
export class RolesPrismaRepository {
  /**
   * Find role by name
   */
  async findByName(tenantSlug: string, roleName: string): Promise<RoleRecord | null> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               name,
               description,
               created_at as "createdAt",
               updated_at as "updatedAt"
        FROM roles
        WHERE name = ${roleName}
        LIMIT 1
      `;
      return rows[0] ?? null;
    });
  }

  /**
   * Find all roles
   */
  async findAll(tenantSlug: string): Promise<RoleRecord[]> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        SELECT id,
               name,
               description,
               created_at as "createdAt",
               updated_at as "updatedAt"
        FROM roles
        ORDER BY name
      `;
      return rows as RoleRecord[];
    });
  }

  /**
   * Get user roles
   */
  async getUserRoles(tenantSlug: string, userId: string): Promise<RoleRecord[]> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        SELECT r.id,
               r.name,
               r.description,
               r.created_at as "createdAt",
               r.updated_at as "updatedAt"
        FROM roles r
        INNER JOIN user_role ur ON r.id = ur.role_id
        WHERE ur.user_id = ${userId}::UUID
        ORDER BY r.name
      `;
      return rows as RoleRecord[];
    });
  }

  /**
   * Assign role to user
   */
  async assignRoleToUser(
    tenantSlug: string,
    userId: string,
    roleId: string,
  ): Promise<UserRoleRecord> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        INSERT INTO user_role (user_id, role_id)
        VALUES (${userId}::UUID, ${roleId}::UUID)
        ON CONFLICT (user_id, role_id) DO NOTHING
        RETURNING id,
                  user_id as "userId",
                  role_id as "roleId",
                  created_at as "createdAt"
      `;

      if (!rows[0]) {
        // Role already assigned, fetch it
        const existing = await tx.$queryRaw<any[]>`
          SELECT id,
                 user_id as "userId",
                 role_id as "roleId",
                 created_at as "createdAt"
          FROM user_role
          WHERE user_id = ${userId}::UUID AND role_id = ${roleId}::UUID
          LIMIT 1
        `;
        return existing[0] as UserRoleRecord;
      }

      return rows[0] as UserRoleRecord;
    });
  }

  /**
   * Assign role to user by role name
   */
  async assignRoleToUserByName(
    tenantSlug: string,
    userId: string,
    roleName: string,
  ): Promise<UserRoleRecord | null> {
    const role = await this.findByName(tenantSlug, roleName);
    if (!role) {
      return null;
    }
    return this.assignRoleToUser(tenantSlug, userId, role.id);
  }

  /**
   * Remove role from user
   */
  async removeRoleFromUser(tenantSlug: string, userId: string, roleId: string): Promise<boolean> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const rows = await tx.$queryRaw<any[]>`
        DELETE FROM user_role
        WHERE user_id = ${userId}::UUID AND role_id = ${roleId}::UUID
        RETURNING id
      `;
      return !!rows[0];
    });
  }

  /**
   * Remove all roles from user
   */
  async removeAllRolesFromUser(tenantSlug: string, userId: string): Promise<number> {
    return PrismaTenantClientFactory.withTenant(tenantSlug, async (tx) => {
      const result = await tx.$executeRaw`
        DELETE FROM user_role
        WHERE user_id = ${userId}::UUID
      `;
      return result as number;
    });
  }
}
