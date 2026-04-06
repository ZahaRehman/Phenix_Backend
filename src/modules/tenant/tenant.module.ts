import { Module, Global } from '@nestjs/common';
import { TenantsRepository } from './repositories/tenants.repository';
import { TenantSchemasRepository } from './repositories/tenant-schemas.repository';
import { TenantGuard } from '@shared/guards/tenant.guard';

/**
 * Tenant Module
 *
 * Provides tenant resolution and multi-tenancy support.
 *
 * This module is marked as @Global() so it can be imported once
 * in AppModule and used throughout the application.
 */
@Global()
@Module({
  imports: [],
  providers: [TenantsRepository, TenantSchemasRepository, TenantGuard],
  exports: [
    TenantsRepository,
    TenantSchemasRepository,
    TenantGuard,
    // No TypeORM exports; Prisma is primary data access
  ],
})
export class TenantModule {}
