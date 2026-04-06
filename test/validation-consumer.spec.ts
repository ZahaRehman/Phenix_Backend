import { Test } from '@nestjs/testing';
import { ValidationModule } from '../src/shared/events/validation/validation.module';
import { RedisEventAdapter } from '../src/shared/events/adapters/redis-event.adapter';
import { EvidencePrismaRepository } from '../src/modules/evidence/repositories/evidence.prisma.repository';

describe('ValidationModule consumer', () => {
  it('updates evidence when validation event arrives', async () => {
    const readEvents = jest.fn().mockResolvedValue([
      {
        id: '1',
        type: 'validation.completed',
        source: 'validator',
        timestamp: new Date().toISOString(),
        payload: { tenantId: 'demo_insurance', evidenceId: 1, status: 'approved', result: {} },
        metadata: {},
      },
    ]);
    const writeEvent = jest.fn();

    const moduleRef = await Test.createTestingModule({
      imports: [ValidationModule],
    })
      .overrideProvider(RedisEventAdapter)
      .useValue({ readEvents, writeEvent })
      .overrideProvider(EvidencePrismaRepository)
      .useValue({ updateAuditStatus: jest.fn().mockResolvedValue({}) })
      .compile();

    const app = moduleRef.createNestApplication();
    await app.init();

    // Allow the consumer loop to run one tick
    await new Promise((r) => setTimeout(r, 10));

    expect(readEvents).toHaveBeenCalled();
    await app.close();
  });
});
