import { Injectable } from '@nestjs/common';
import type { TenantRecord } from '../types/tenant.types';
import { PrismaTenantClientFactory } from '@shared/database/prisma-tenant.factory';

/**
 * Tenants Repository
 *
 * Handles queries for the tenants table in the public schema.
 * Used for tenant resolution (lookup by slug).
 */
@Injectable()
export class TenantsRepository {
  constructor() {}

  /**
   * Find tenant by slug
   *
   * @param slug - Tenant slug (e.g., 'abc-insurance')
   * @returns Tenant entity or null
   */
  async findBySlug(slug: string): Promise<TenantRecord | null> {
    const prisma = PrismaTenantClientFactory.getClient();
    const rows = await prisma.$queryRaw<any[]>`
      SELECT id, slug, name, status, created_at as "createdAt", updated_at as "updatedAt"
      FROM public.tenants
      WHERE slug = ${slug}
      LIMIT 1
    `;
    return rows[0] ?? null;
  }

  /**
   * Find tenant by ID
   *
   * @param id - Tenant UUID
   * @returns Tenant entity or null
   */
  async findById(id: string): Promise<TenantRecord | null> {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      return null;
    }
    const prisma = PrismaTenantClientFactory.getClient();
    const query = `SELECT id, slug, name, status, created_at as "createdAt", updated_at as "updatedAt"
      FROM public.tenants
      WHERE id = CAST('${id.replace(/'/g, "''")}' AS uuid)
      LIMIT 1`;
    const rows = (await prisma.$queryRawUnsafe(query)) as any[];
    return rows[0] ?? null;
  }

  /**
   * Find all active tenants
   *
   * @returns Array of active tenants
   */
  async findAllActive(): Promise<TenantRecord[]> {
    const prisma = PrismaTenantClientFactory.getClient();
    const rows = await prisma.$queryRaw<any[]>`
      SELECT id, slug, name, status, created_at as "createdAt", updated_at as "updatedAt"
      FROM public.tenants
      WHERE status = 'active'
      ORDER BY created_at ASC
    `;
    return rows as unknown as TenantRecord[];
  }

  async isActive(slug: string): Promise<boolean> {
    const tenant = await this.findBySlug(slug);
    return tenant !== null && (tenant as any).status === 'active';
  }
}
