import { Test, TestingModule } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { EventBusService } from './event-bus.service';
import { EventEnvelope } from '../interfaces/event-envelope.interface';

describe('EventBusService', () => {
  let service: EventBusService;
  let eventEmitter: jest.Mocked<EventEmitter2>;

  beforeEach(async () => {
    const mockEventEmitter = {
      emit: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventBusService,
        {
          provide: EventEmitter2,
          useValue: mockEventEmitter,
        },
      ],
    }).compile();

    service = module.get<EventBusService>(EventBusService);
    eventEmitter = module.get(EventEmitter2);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createEnvelope', () => {
    it('should create a valid event envelope', () => {
      const payload = { claimId: 'claim-123', status: 'created' };
      const envelope = service.createEnvelope(
        'claim.created',
        'claims',
        payload,
        'tenant-123',
        { id: 'user-456', role: 'user' },
        { correlationId: 'corr-789' },
      );

      expect(envelope).toBeDefined();
      expect(envelope.id).toBeDefined();
      expect(envelope.type).toBe('claim.created');
      expect(envelope.source).toBe('claims');
      expect(envelope.timestamp).toBeDefined();
      expect(envelope.tenantId).toBe('tenant-123');
      expect(envelope.actor).toEqual({ id: 'user-456', role: 'user' });
      expect(envelope.payload).toEqual(payload);
      expect(envelope.metadata).toEqual({ correlationId: 'corr-789' });
      expect(envelope.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    });

    it('should create envelope with optional fields undefined', () => {
      const payload = { claimId: 'claim-123' };
      const envelope = service.createEnvelope('claim.created', 'claims', payload);

      expect(envelope.tenantId).toBeUndefined();
      expect(envelope.actor).toBeUndefined();
      expect(envelope.metadata).toEqual({});
    });

    it('should use ISO 8601 timestamp format', () => {
      const envelope = service.createEnvelope('test.event', 'test', {});
      const timestamp = new Date(envelope.timestamp);

      expect(timestamp.getTime()).not.toBeNaN();
      expect(envelope.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    });
  });

  describe('emit', () => {
    it('should emit event through EventEmitter2', async () => {
      const envelope: EventEnvelope = service.createEnvelope(
        'claim.created',
        'claims',
        { claimId: 'claim-123' },
        'tenant-123',
      );

      await service.emit(envelope);

      expect(eventEmitter.emit).toHaveBeenCalledWith('claim.created', envelope);
      expect(eventEmitter.emit).toHaveBeenCalledTimes(1);
    });

    it('should throw error if emission fails', async () => {
      const envelope: EventEnvelope = service.createEnvelope('claim.created', 'claims', {
        claimId: 'claim-123',
      });

      eventEmitter.emit.mockImplementation(() => {
        throw new Error('Emission failed');
      });

      await expect(service.emit(envelope)).rejects.toThrow('Emission failed');
    });
  });

  describe('emitEvent', () => {
    it('should create envelope and emit event in one call', async () => {
      const payload = { claimId: 'claim-123', status: 'created' };

      await service.emitEvent(
        'claim.created',
        'claims',
        payload,
        'tenant-123',
        { id: 'user-456', role: 'user' },
        { correlationId: 'corr-789' },
      );

      expect(eventEmitter.emit).toHaveBeenCalledTimes(1);
      const emittedEvent = eventEmitter.emit.mock.calls[0][1] as EventEnvelope;
      expect(emittedEvent.type).toBe('claim.created');
      expect(emittedEvent.source).toBe('claims');
      expect(emittedEvent.payload).toEqual(payload);
      expect(emittedEvent.tenantId).toBe('tenant-123');
      expect(emittedEvent.actor).toEqual({ id: 'user-456', role: 'user' });
      expect(emittedEvent.metadata).toEqual({ correlationId: 'corr-789' });
    });
  });
});
