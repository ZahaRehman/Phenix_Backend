import { Injectable, Logger } from '@nestjs/common';
import { PrismaTenantClientFactory } from '@shared/database/prisma-tenant.factory';

@Injectable()
export class AppService {
  private readonly logger = new Logger(AppService.name);

  getHealth(): { status: string; timestamp: string } {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }

  getRoot(): { message: string; version: string } {
    return {
      message: 'Phenix Backend API - Agentic Insurance AI System',
      version: '1.0.0',
    };
  }

  async getSchemaStatus(): Promise<{
    initialized: boolean;
    extensions: Array<{ name: string; version: string }>;
    globalTables: Array<{ name: string; exists: boolean }>;
    functions: Array<{ name: string; exists: boolean }>;
    tenantSchemas: Array<{
      tenantId: string;
      tenantSlug: string;
      tenantName: string;
      schemaName: string;
      tableCount: number;
      expectedTables: number;
      status: string;
    }>;
    summary: {
      totalTenants: number;
      schemasCreated: number;
      schemasComplete: number;
    };
  }> {
    const prisma = PrismaTenantClientFactory.getClient();

    try {
      const extensions = await prisma.$queryRaw<Array<{ extname: string; extversion: string }>>`
        SELECT extname, extversion 
        FROM pg_extension 
        WHERE extname IN ('uuid-ossp', 'pg_trgm')
        ORDER BY extname
      `;

      const globalTables = await prisma.$queryRaw<Array<{ tablename: string }>>`
        SELECT tablename 
        FROM pg_tables 
        WHERE schemaname = 'public' 
        AND tablename IN ('tenants', 'tenant_schemas', 'audit_logs')
        ORDER BY tablename
      `;

      const functions = await prisma.$queryRaw<Array<{ proname: string }>>`
        SELECT proname 
        FROM pg_proc 
        WHERE proname LIKE '%tenant%'
        AND pronamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
        ORDER BY proname
      `;

      let tenantSchemasRaw: Array<{
        tenant_id: string;
        tenant_slug: string;
        tenant_name: string;
        schema_name: string;
        migrated_version: number;
        table_count: bigint;
        created_at: Date;
      }> = [];

      try {
        tenantSchemasRaw = await prisma.$queryRaw<
          Array<{
            tenant_id: string;
            tenant_slug: string;
            tenant_name: string;
            schema_name: string;
            migrated_version: number;
            table_count: bigint;
            created_at: Date;
          }>
        >`
          SELECT * FROM list_all_tenant_schemas()
        `;
      } catch (error) {
        this.logger.warn(
          'list_all_tenant_schemas function not found, querying tenant_schemas directly',
          {
            error: error instanceof Error ? error.message : String(error),
          },
        );
        try {
          tenantSchemasRaw = await prisma.$queryRaw<
            Array<{
              tenant_id: string;
              tenant_slug: string;
              tenant_name: string;
              schema_name: string;
              migrated_version: number;
              table_count: bigint;
              created_at: Date;
            }>
          >`
            SELECT 
              t.id as tenant_id,
              t.slug as tenant_slug,
              t.name as tenant_name,
              ts.schema_name,
              ts.migrated_version,
              (SELECT count(*) FROM information_schema.tables WHERE table_schema = ts.schema_name)::bigint as table_count,
              ts.created_at
            FROM public.tenants t
            JOIN public.tenant_schemas ts ON t.id = ts.tenant_id
            WHERE t.status = 'active'
            ORDER BY ts.created_at DESC
          `;
        } catch (fallbackError) {
          this.logger.warn('tenant_schemas table not found, returning empty tenant list', {
            error: fallbackError instanceof Error ? fallbackError.message : String(fallbackError),
          });
          tenantSchemasRaw = [];
        }
      }

      const expectedTables = 28;
      const tenantSchemas = tenantSchemasRaw.map((ts) => ({
        tenantId: ts.tenant_id,
        tenantSlug: ts.tenant_slug,
        tenantName: ts.tenant_name,
        schemaName: ts.schema_name,
        tableCount: Number(ts.table_count),
        expectedTables,
        status: Number(ts.table_count) === expectedTables ? 'complete' : 'incomplete',
      }));

      const requiredExtensions = ['uuid-ossp', 'pg_trgm'];
      const requiredTables = ['tenants', 'tenant_schemas', 'audit_logs'];
      const requiredFunctions = [
        'list_all_tenant_schemas',
        'get_tenant_schema',
        'get_tenant_by_slug',
      ];

      const extensionsExist = requiredExtensions.every((ext) =>
        extensions.some((e: { extname: string; extversion: string }) => e.extname === ext),
      );
      const tablesExist = requiredTables.every((table) =>
        globalTables.some((t: { tablename: string }) => t.tablename === table),
      );
      const functionsExist = requiredFunctions.every((func) =>
        functions.some((f: { proname: string }) => f.proname === func),
      );

      const initialized = extensionsExist && tablesExist && functionsExist;

      return {
        initialized,
        extensions: extensions.map((e: { extname: string; extversion: string }) => ({
          name: e.extname,
          version: e.extversion,
        })),
        globalTables: requiredTables.map((table) => ({
          name: table,
          exists: globalTables.some((t: { tablename: string }) => t.tablename === table),
        })),
        functions: requiredFunctions.map((func) => ({
          name: func,
          exists: functions.some((f: { proname: string }) => f.proname === func),
        })),
        tenantSchemas,
        summary: {
          totalTenants: tenantSchemas.length,
          schemasCreated: tenantSchemas.length,
          schemasComplete: tenantSchemas.filter((ts) => ts.status === 'complete').length,
        },
      };
    } catch (error) {
      this.logger.error('Failed to check schema status', {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }
}
