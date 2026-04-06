import { Module, OnModuleInit } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { RedisEventAdapter } from '../adapters/redis-event.adapter';
import { EventBusService } from '../event-bus.service';
import { EvidencePrismaRepository } from '@modules/evidence/repositories/evidence.prisma.repository';
import { PrismaTenantClientFactory } from '@shared/database/prisma-tenant.factory';

@Module({
  imports: [ConfigModule],
  providers: [RedisEventAdapter, EventBusService, EvidencePrismaRepository],
  exports: [],
})
export class ValidationModule implements OnModuleInit {
  constructor(
    private readonly redis: RedisEventAdapter,
    private readonly events: EventBusService,
    private readonly evidenceRepo: EvidencePrismaRepository,
  ) {}

  async onModuleInit() {
    // Start background poller for validation stream
    void this.pollValidationStream();
  }

  private async pollValidationStream() {
    while (true) {
      const events = await this.redis.readEvents({
        groupName: 'phenix:validation',
        count: 10,
        block: 1000,
      });
      for (const ev of events) {
        try {
          const { tenantId, evidenceId, status, result } = ev.payload as any;
          if (!tenantId || !evidenceId) continue;
          await PrismaTenantClientFactory.withTenant(tenantId, async () => {
            await this.evidenceRepo.updateAuditStatus(
              tenantId,
              Number(evidenceId),
              status || 'approved',
              result || {},
            );
            await this.events.emitEvent(
              'evidence.validated',
              'validation',
              { evidenceId },
              tenantId,
            );
          });
        } catch (err) {
          // Swallow to keep loop alive
        }
      }
    }
  }
}
