import { Injectable, Logger } from '@nestjs/common';
import { RedisEventAdapter } from '../adapters/redis-event.adapter';

@Injectable()
export class ValidationProducer {
  private readonly logger = new Logger(ValidationProducer.name);
  constructor(private readonly redis: RedisEventAdapter) {}

  async enqueueEvidenceValidation(tenantId: string, claimId: string, evidenceId: number) {
    try {
      await this.redis.writeEvent({
        id: `${Date.now()}-${evidenceId}`,
        type: 'validation.requested',
        source: 'backend',
        timestamp: new Date().toISOString(),
        tenantId,
        payload: { tenantId, claimId, evidenceId },
        metadata: {},
      });
    } catch (e) {
      this.logger.warn('Failed to enqueue validation', {
        tenantId,
        claimId,
        evidenceId,
        error: (e as Error).message,
      });
    }
  }
}
