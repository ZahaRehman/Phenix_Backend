/**
 * Example Usage of Event Bus Service in Claims Module
 *
 * This file demonstrates how to use the EventBusService to emit
 * typed events in the claims service.
 *
 * NOTE: This is an example file - actual implementation should be
 * in claims.service.ts following the service pattern.
 */

import { Injectable } from '@nestjs/common';
import { EventBusService } from '@shared/events/event-bus.service';
import {
  ClaimCreatedPayload,
  ClaimUpdatedPayload,
  EvidenceUploadedPayload,
  CLAIM_EVENT_TYPES,
} from '../events/claim-events';

/**
 * Example Claims Service showing event emission
 *
 * This demonstrates the recommended pattern for emitting events
 * after state changes in the claims module.
 */
@Injectable()
export class ClaimsServiceExample {
  constructor(private readonly eventBus: EventBusService) {}

  /**
   * Example: Create a claim and emit a 'claim.created' event
   *
   * @param tenantId - Tenant ID
   * @param userId - User ID who created the claim
   * @param claimData - Claim data
   * @returns Created claim
   */
  async createClaimExample(
    tenantId: string,
    userId: string,
    claimData: { claimId: string; policyId?: string; status: string },
  ) {
    // ... business logic to create claim ...
    // const claim = await this.repository.create(tenantId, claimData);

    // Emit event using the convenience method
    await this.eventBus.emitEvent<ClaimCreatedPayload>(
      CLAIM_EVENT_TYPES.CREATED,
      'claims', // source module
      {
        claimId: claimData.claimId,
        policyId: claimData.policyId,
        createdBy: userId,
        status: claimData.status,
        itemsCount: 0,
      },
      tenantId,
      { id: userId, role: 'user' }, // actor
      { correlationId: 'example-correlation-id' }, // metadata
    );

    // Alternative: Create envelope manually if you need more control
    // const event = this.eventBus.createEnvelope<ClaimCreatedPayload>(
    //   CLAIM_EVENT_TYPES.CREATED,
    //   'claims',
    //   {
    //     claimId: claimData.claimId,
    //     policyId: claimData.policyId,
    //     createdBy: userId,
    //     status: claimData.status,
    //   },
    //   tenantId,
    //   { id: userId, role: 'user' },
    //   { correlationId: 'example-correlation-id' },
    // );
    // await this.eventBus.emit(event);

    return claimData; // return actual claim
  }

  /**
   * Example: Update a claim and emit a 'claim.updated' event
   *
   * @param tenantId - Tenant ID
   * @param claimId - Claim ID
   * @param userId - User ID who updated the claim
   * @param updateData - Updated claim data
   */
  async updateClaimExample(
    tenantId: string,
    claimId: string,
    userId: string,
    updateData: { status?: string; notes?: string },
  ) {
    // ... business logic to update claim ...
    // const previousValues = { status: claim.status };
    // await this.repository.update(tenantId, claimId, updateData);

    // Emit event
    await this.eventBus.emitEvent<ClaimUpdatedPayload>(
      CLAIM_EVENT_TYPES.UPDATED,
      'claims',
      {
        claimId,
        updatedBy: userId,
        status: updateData.status || 'updated',
        changedFields: Object.keys(updateData),
        // previousValues: { status: previousValues.status },
      },
      tenantId,
      { id: userId, role: 'user' },
    );
  }

  async uploadEvidenceExample(
    tenantId: string,
    claimId: string,
    evidenceData: {
      evidenceId: string;
      claimItemId: number;
      evidenceType: string;
      fileSize: number;
      fileType: string;
    },
    userId: string,
  ) {
    // ... business logic to upload evidence ...

    // Emit event
    await this.eventBus.emitEvent<EvidenceUploadedPayload>(
      CLAIM_EVENT_TYPES.EVIDENCE_UPLOADED,
      'claims',
      {
        claimId,
        claimItemId: evidenceData.claimItemId,
        evidenceId: evidenceData.evidenceId,
        evidenceType: evidenceData.evidenceType,
        uploadedBy: userId,
        fileSize: evidenceData.fileSize,
        fileType: evidenceData.fileType,
      },
      tenantId,
      { id: userId, role: 'user' },
    );
  }

  /**
   * Example: Listening to events in another service/listener
   *
   * To listen to events, use NestJS @OnEvent() decorator:
   *
   * @OnEvent(CLAIM_EVENT_TYPES.CREATED)
   * async handleClaimCreated(event: ClaimCreatedEvent) {
   *   console.log('Claim created:', event.payload.claimId);
   *   console.log('Tenant:', event.tenantId);
   *   console.log('Actor:', event.actor);
   *   // Process event...
   * }
   */
}
