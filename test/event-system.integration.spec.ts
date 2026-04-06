import { Test, TestingModule } from '@nestjs/testing';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { OnEvent } from '@nestjs/event-emitter';
import { EventBusService } from '@shared/events/event-bus.service';
import { ClaimCreatedPayload, CLAIM_EVENT_TYPES } from '@modules/claims/events/claim-events';
import { EventEnvelope } from '@shared/interfaces/event-envelope.interface';

/**
 * Integration test for the Event System
 * Tests event emission and listening across modules
 */
describe('Event System Integration', () => {
  let module: TestingModule;
  let eventBus: EventBusService;
  let receivedEvents: EventEnvelope<ClaimCreatedPayload>[];

  @OnEvent(CLAIM_EVENT_TYPES.CREATED)
  class TestClaimListener {
    handle(event: EventEnvelope<ClaimCreatedPayload>) {
      receivedEvents.push(event);
    }
  }

  beforeEach(async () => {
    receivedEvents = [];

    module = await Test.createTestingModule({
      imports: [
        EventEmitterModule.forRoot({
          wildcard: true,
          delimiter: '.',
        }),
      ],
      providers: [EventBusService, TestClaimListener],
    }).compile();

    eventBus = module.get<EventBusService>(EventBusService);
  });

  afterEach(async () => {
    await module.close();
  });

  it('should emit and receive claim.created event', async () => {
    const payload: ClaimCreatedPayload = {
      claimId: 'claim-integration-test',
      policyId: 'policy-123',
      createdBy: 'user-456',
      status: 'draft',
      itemsCount: 2,
    };

    await eventBus.emitEvent<ClaimCreatedPayload>(
      CLAIM_EVENT_TYPES.CREATED,
      'claims',
      payload,
      'tenant-123',
      { id: 'user-456', role: 'user' },
      { correlationId: 'test-correlation-id' },
    );

    // Wait a bit for async event processing
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(receivedEvents.length).toBe(1);
    const receivedEvent = receivedEvents[0];

    expect(receivedEvent.type).toBe(CLAIM_EVENT_TYPES.CREATED);
    expect(receivedEvent.source).toBe('claims');
    expect(receivedEvent.tenantId).toBe('tenant-123');
    expect(receivedEvent.actor).toEqual({ id: 'user-456', role: 'user' });
    expect(receivedEvent.payload.claimId).toBe('claim-integration-test');
    expect(receivedEvent.payload.status).toBe('draft');
    expect(receivedEvent.metadata?.correlationId).toBe('test-correlation-id');
  });

  it('should handle multiple events', async () => {
    const payloads: ClaimCreatedPayload[] = [
      {
        claimId: 'claim-1',
        createdBy: 'user-1',
        status: 'draft',
      },
      {
        claimId: 'claim-2',
        createdBy: 'user-2',
        status: 'draft',
      },
    ];

    for (const payload of payloads) {
      await eventBus.emitEvent(CLAIM_EVENT_TYPES.CREATED, 'claims', payload, 'tenant-123');
    }

    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(receivedEvents.length).toBe(2);
    expect(receivedEvents[0].payload.claimId).toBe('claim-1');
    expect(receivedEvents[1].payload.claimId).toBe('claim-2');
  });
});
