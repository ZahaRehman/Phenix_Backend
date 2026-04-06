import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EvidenceService } from './evidence.service';
import { EvidenceController } from './evidence.controller';
import { StorageModule } from '@shared/storage/storage.module';
import { TenantModule } from '@modules/tenant/tenant.module';
import { AuditModule } from '@shared/audit/audit.module';
import { EventsModule } from '@shared/events/events.module';
import { EvidencePrismaRepository } from './repositories/evidence.prisma.repository';
import { ClaimItemsPrismaRepository } from '@modules/claims/repositories/claim-items.prisma.repository';
import { ClaimsPrismaRepository } from '@modules/claims/repositories/claims.prisma.repository';
import { ItemEvaluationsPrismaRepository } from '@modules/claims/repositories/item-evaluations.prisma.repository';
import { TenantsRepository } from '@modules/tenant/repositories/tenants.repository';
import { RedisEvidenceIndexService } from './services/redis-evidence-index.service';

@Module({
  imports: [StorageModule, TenantModule, AuditModule, EventsModule, ConfigModule],
  providers: [
    EvidenceService,
    EvidencePrismaRepository,
    ClaimItemsPrismaRepository,
    ClaimsPrismaRepository,
    ItemEvaluationsPrismaRepository,
    TenantsRepository,
    RedisEvidenceIndexService,
    {
      provide: 'IEvidenceService',
      useClass: EvidenceService,
    },
  ],
  controllers: [EvidenceController],
  exports: ['IEvidenceService', RedisEvidenceIndexService],
})
export class EvidenceModule {}
