import {
  ClaimCreatedPayload,
  ClaimCreatedEvent,
  ClaimUpdatedPayload,
  EvidenceUploadedPayload,
  CLAIM_EVENT_TYPES,
} from './claim-events';

describe('Claim Events', () => {
  describe('Event Types', () => {
    it('should have correct event type constants', () => {
      expect(CLAIM_EVENT_TYPES.CREATED).toBe('claim.created');
      expect(CLAIM_EVENT_TYPES.UPDATED).toBe('claim.updated');
      expect(CLAIM_EVENT_TYPES.STATUS_CHANGED).toBe('claim.status.changed');
      expect(CLAIM_EVENT_TYPES.EVIDENCE_UPLOADED).toBe('claim.evidence.uploaded');
    });
  });

  describe('ClaimCreatedPayload', () => {
    it('should match EventEnvelope structure', () => {
      const payload: ClaimCreatedPayload = {
        claimId: 'claim-123',
        policyId: 'policy-456',
        createdBy: 'user-789',
        status: 'draft',
        itemsCount: 3,
      };

      const event: ClaimCreatedEvent = {
        id: 'event-id',
        type: CLAIM_EVENT_TYPES.CREATED,
        source: 'claims',
        timestamp: new Date().toISOString(),
        tenantId: 'tenant-123',
        actor: { id: 'user-789', role: 'user' },
        payload,
        metadata: {},
      };

      expect(event.payload.claimId).toBe('claim-123');
      expect(event.payload.policyId).toBe('policy-456');
      expect(event.payload.createdBy).toBe('user-789');
      expect(event.payload.status).toBe('draft');
      expect(event.payload.itemsCount).toBe(3);
    });
  });

  describe('ClaimUpdatedPayload', () => {
    it('should support partial updates', () => {
      const payload: ClaimUpdatedPayload = {
        claimId: 'claim-123',
        updatedBy: 'user-789',
        status: 'submitted',
        changedFields: ['status', 'notes'],
        previousValues: { status: 'draft' },
      };

      expect(payload.changedFields).toContain('status');
      expect(payload.previousValues?.status).toBe('draft');
    });
  });

  describe('EvidenceUploadedPayload', () => {
    it('should include all evidence metadata', () => {
      const payload: EvidenceUploadedPayload = {
        claimId: 'claim-123',
        claimItemId: 456,
        evidenceId: 'evidence-789',
        evidenceType: 'receipt',
        uploadedBy: 'user-123',
        fileSize: 1024000,
        fileType: 'image/jpeg',
      };

      expect(payload.evidenceType).toBe('receipt');
      expect(payload.fileSize).toBe(1024000);
    });
  });
});
