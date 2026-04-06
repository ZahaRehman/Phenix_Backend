import { Injectable } from '@nestjs/common';
import type { TenantSchemaRecord } from '../types/tenant.types';
import { PrismaTenantClientFactory } from '@shared/database/prisma-tenant.factory';

/**
 * Tenant Schemas Repository
 *
 * Handles queries for the tenant_schemas table in the public schema.
 * Used for tracking tenant schema creation and migration versions.
 */
@Injectable()
export class TenantSchemasRepository {
  constructor() {}

  /**
   * Find tenant schema by schema name
   *
   * @param schemaName - Schema name (e.g., 'tenant_abc_insurance')
   * @returns TenantSchema entity or null
   */
  async findBySchemaName(schemaName: string): Promise<TenantSchemaRecord | null> {
    const prisma = PrismaTenantClientFactory.getClient();
    const rows = await prisma.$queryRaw<any[]>`
      SELECT ts.id,
             ts.tenant_id as "tenantId",
             ts.schema_name as "schemaName",
             ts.migrated_version as "migratedVersion",
             ts.created_at as "createdAt",
             ts.updated_at as "updatedAt"
      FROM public.tenant_schemas ts
      WHERE ts.schema_name = ${schemaName}
      LIMIT 1
    `;
    return rows[0] ?? null;
  }

  /**
   * Find tenant schema by tenant ID
   *
   * @param tenantId - Tenant UUID
   * @returns TenantSchema entity or null
   */
  async findByTenantId(tenantId: string): Promise<TenantSchemaRecord | null> {
    const prisma = PrismaTenantClientFactory.getClient();
    const rows = await prisma.$queryRaw<any[]>`
      SELECT ts.id,
             ts.tenant_id as "tenantId",
             ts.schema_name as "schemaName",
             ts.migrated_version as "migratedVersion",
             ts.created_at as "createdAt",
             ts.updated_at as "updatedAt"
      FROM public.tenant_schemas ts
      WHERE ts.tenant_id = ${tenantId}
      LIMIT 1
    `;
    return rows[0] ?? null;
  }

  /**
   * Create a new tenant schema record
   *
   * @param tenantId - Tenant UUID
   * @param schemaName - Schema name (e.g., 'tenant_abc_insurance')
   * @param migratedVersion - Initial migration version (default: 0)
   * @returns Created TenantSchema entity
   */
  async create(
    tenantId: string,
    schemaName: string,
    migratedVersion: number = 0,
  ): Promise<TenantSchemaRecord> {
    const prisma = PrismaTenantClientFactory.getClient();
    const rows = await prisma.$queryRaw<any[]>`
      INSERT INTO public.tenant_schemas (tenant_id, schema_name, migrated_version)
      VALUES (${tenantId}, ${schemaName}, ${migratedVersion})
      RETURNING id,
                tenant_id as "tenantId",
                schema_name as "schemaName",
                migrated_version as "migratedVersion",
                created_at as "createdAt",
                updated_at as "updatedAt"
    `;
    return rows[0] as TenantSchemaRecord;
  }

  /**
   * Update migration version for a tenant schema
   *
   * @param schemaName - Schema name
   * @param migratedVersion - New migration version
   * @returns Updated TenantSchema entity
   */
  async updateMigrationVersion(
    schemaName: string,
    migratedVersion: number,
  ): Promise<TenantSchemaRecord> {
    const prisma = PrismaTenantClientFactory.getClient();
    const rows = await prisma.$queryRaw<any[]>`
      UPDATE public.tenant_schemas
      SET migrated_version = ${migratedVersion}, updated_at = now()
      WHERE schema_name = ${schemaName}
      RETURNING id,
                tenant_id as "tenantId",
                schema_name as "schemaName",
                migrated_version as "migratedVersion",
                created_at as "createdAt",
                updated_at as "updatedAt"
    `;
    if (!rows[0]) {
      throw new Error(`Tenant schema not found: ${schemaName}`);
    }
    return rows[0] as TenantSchemaRecord;
  }

  /**
   * Get all tenant schemas
   *
   * @returns Array of all TenantSchema entities
   */
  async findAll(): Promise<TenantSchemaRecord[]> {
    const prisma = PrismaTenantClientFactory.getClient();
    const rows = await prisma.$queryRaw<any[]>`
      SELECT id,
             tenant_id as "tenantId",
             schema_name as "schemaName",
             migrated_version as "migratedVersion",
             created_at as "createdAt",
             updated_at as "updatedAt"
      FROM public.tenant_schemas
      ORDER BY created_at ASC
    `;
    return rows as unknown as TenantSchemaRecord[];
  }
}
