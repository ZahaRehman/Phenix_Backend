import { EventEnvelope } from '@shared/interfaces/event-envelope.interface';

/**
 * Claims Module Event Schemas
 *
 * Defines all event types and payloads for the claims module.
 */

// ============================================================================
// Claim Lifecycle Events
// ============================================================================

export interface ClaimCreatedPayload {
  claimId: string;
  policyId?: string;
  createdBy: string;
  status: string;
  itemsCount?: number;
}

export type ClaimCreatedEvent = EventEnvelope<ClaimCreatedPayload>;

export interface ClaimUpdatedPayload {
  claimId: string;
  updatedBy: string;
  status: string;
  changedFields: string[];
  previousValues?: Record<string, any>;
}

export type ClaimUpdatedEvent = EventEnvelope<ClaimUpdatedPayload>;

export interface ClaimStatusChangedPayload {
  claimId: string;
  previousStatus: string;
  newStatus: string;
  changedBy: string;
  reason?: string;
}

export type ClaimStatusChangedEvent = EventEnvelope<ClaimStatusChangedPayload>;

export interface ClaimAccessEmailSentPayload {
  claimId: string;
  email: string;
  sentBy?: string;
}

export type ClaimAccessEmailSentEvent = EventEnvelope<ClaimAccessEmailSentPayload>;

export interface ClaimDeletedPayload {
  claimId: string;
  deletedBy: string;
  deletedAt: string;
}

export type ClaimDeletedEvent = EventEnvelope<ClaimDeletedPayload>;

// ============================================================================
// Claim Items Events
// ============================================================================

export interface ClaimItemsAddedPayload {
  claimId: string;
  itemIds: string[];
  addedBy: string;
}

export type ClaimItemsAddedEvent = EventEnvelope<ClaimItemsAddedPayload>;

export interface ClaimItemUpdatedPayload {
  claimId: string;
  itemId: string;
  updatedFields: string[];
  updatedBy: string;
}

export type ClaimItemUpdatedEvent = EventEnvelope<ClaimItemUpdatedPayload>;

export interface ClaimItemRemovedPayload {
  claimId: string;
  itemId: string;
  removedBy: string;
}

export type ClaimItemRemovedEvent = EventEnvelope<ClaimItemRemovedPayload>;

// ============================================================================
// Evidence Events
// ============================================================================

export interface EvidenceUploadedPayload {
  claimId: string;
  claimItemId: number;
  evidenceId: string;
  evidenceType: string;
  uploadedBy: string;
  fileSize?: number;
  fileType?: string;
}

export type EvidenceUploadedEvent = EventEnvelope<EvidenceUploadedPayload>;

export interface EvidenceRemovedPayload {
  claimId: string;
  evidenceId: string;
  removedBy: string;
}

export type EvidenceRemovedEvent = EventEnvelope<EvidenceRemovedPayload>;

export interface EvidenceValidatedPayload {
  claimId: string;
  evidenceId: string;
  isValid: boolean;
  validationResult?: Record<string, any>;
  validatedBy?: string;
}

export type EvidenceValidatedEvent = EventEnvelope<EvidenceValidatedPayload>;

export interface EvidenceAnalyzedPayload {
  claimId: string;
  claimItemId: number;
  evidenceId: string;
  evidenceType: string;
  auditStatus: string;
  analysisResult: Record<string, any>;
  analyzedBy?: string;
}

export type EvidenceAnalyzedEvent = EventEnvelope<EvidenceAnalyzedPayload>;

// ============================================================================
// Claim Processing Events
// ============================================================================

export interface ClaimSubmittedPayload {
  claimId: string;
  submittedBy: string;
  submittedAt: string;
}

export type ClaimSubmittedEvent = EventEnvelope<ClaimSubmittedPayload>;

export interface ClaimReviewedPayload {
  claimId: string;
  reviewedBy: string;
  reviewStatus: 'approved' | 'rejected' | 'needs_more_info';
  reviewNotes?: string;
}

export type ClaimReviewedEvent = EventEnvelope<ClaimReviewedPayload>;

export interface ClaimApprovedPayload {
  claimId: string;
  approvedBy: string;
  approvedAmount?: number;
  approvalNotes?: string;
}

export type ClaimApprovedEvent = EventEnvelope<ClaimApprovedPayload>;

export interface ClaimRejectedPayload {
  claimId: string;
  rejectedBy: string;
  rejectionReason: string;
}

export type ClaimRejectedEvent = EventEnvelope<ClaimRejectedPayload>;

// ============================================================================
// Event Type Constants
// ============================================================================

export const CLAIM_EVENT_TYPES = {
  CREATED: 'claim.created',
  UPDATED: 'claim.updated',
  STATUS_CHANGED: 'claim.status.changed',
  ACCESS_EMAIL_SENT: 'claim.access_email.sent',
  DELETED: 'claim.deleted',
  ITEMS_ADDED: 'claim.items.added',
  ITEM_UPDATED: 'claim.item.updated',
  ITEM_REMOVED: 'claim.item.removed',
  EVIDENCE_UPLOADED: 'claim.evidence.uploaded',
  EVIDENCE_REMOVED: 'claim.evidence.removed',
  EVIDENCE_VALIDATED: 'claim.evidence.validated',
  EVIDENCE_ANALYZED: 'claim.evidence.analyzed',
  SUBMITTED: 'claim.submitted',
  REVIEWED: 'claim.reviewed',
  APPROVED: 'claim.approved',
  REJECTED: 'claim.rejected',
} as const;
