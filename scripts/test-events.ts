#!/usr/bin/env ts-node

/**
 * Manual Test Script for Event System
 *
 * This script demonstrates the event system in action.
 * Run with: npm run test:events (or ts-node scripts/test-events.ts)
 */

import { EventEmitterModule } from '@nestjs/event-emitter';
import { OnEvent } from '@nestjs/event-emitter';
import { Test } from '@nestjs/testing';
import { EventBusService } from '../src/shared/events/event-bus.service';
import {
  ClaimCreatedPayload,
  CLAIM_EVENT_TYPES,
} from '../src/modules/claims/events/claim-events';
import {
  UserRegisteredPayload,
  AUTH_EVENT_TYPES,
} from '../src/modules/auth/events/auth-events';
import { EventEnvelope } from '../src/shared/interfaces/event-envelope.interface';

/**
 * Test listener for claim events
 */
@OnEvent(CLAIM_EVENT_TYPES.CREATED)
class ClaimCreatedListener {
  async handle(event: EventEnvelope<ClaimCreatedPayload>) {
    console.log('📋 Claim Created Event Received:');
    console.log(`   Event ID: ${event.id}`);
    console.log(`   Type: ${event.type}`);
    console.log(`   Tenant: ${event.tenantId}`);
    console.log(`   Actor: ${event.actor?.id} (${event.actor?.role})`);
    console.log(`   Claim ID: ${event.payload.claimId}`);
    console.log(`   Status: ${event.payload.status}`);
    console.log(`   Timestamp: ${event.timestamp}`);
    console.log('');
  }
}

/**
 * Test listener for auth events
 */
@OnEvent(AUTH_EVENT_TYPES.USER_REGISTERED)
class UserRegisteredListener {
  async handle(event: EventEnvelope<UserRegisteredPayload>) {
    console.log('👤 User Registered Event Received:');
    console.log(`   Event ID: ${event.id}`);
    console.log(`   User ID: ${event.payload.userId}`);
    console.log(`   Email: ${event.payload.email}`);
    console.log(`   Method: ${event.payload.registrationMethod}`);
    console.log(`   Is Guest: ${event.payload.isGuest}`);
    console.log('');
  }
}

async function runTests() {
  console.log('🚀 Starting Event System Manual Tests\n');
  console.log('=' .repeat(50));
  console.log('');

  // Create testing module
  const module = await Test.createTestingModule({
    imports: [
      EventEmitterModule.forRoot({
        wildcard: true,
        delimiter: '.',
        verboseMemoryLeak: true,
      }),
    ],
    providers: [EventBusService, ClaimCreatedListener, UserRegisteredListener],
  }).compile();

  const eventBus = module.get<EventBusService>(EventBusService);

  try {
    // Test 1: Claim Created Event
    console.log('📝 Test 1: Emitting claim.created event');
    console.log('-'.repeat(50));

    const claimPayload: ClaimCreatedPayload = {
      claimId: 'CLAIM-TEST-001',
      policyId: 'POL-12345',
      createdBy: 'user-123',
      status: 'draft',
      itemsCount: 5,
    };

    await eventBus.emitEvent(
      CLAIM_EVENT_TYPES.CREATED,
      'claims',
      claimPayload,
      'tenant-abc',
      { id: 'user-123', role: 'customer' },
      { correlationId: 'corr-test-001', testRun: true },
    );

    await new Promise((resolve) => setTimeout(resolve, 200));

    // Test 2: User Registered Event
    console.log('\n📝 Test 2: Emitting auth.user.registered event');
    console.log('-'.repeat(50));

    const userPayload: UserRegisteredPayload = {
      userId: 'user-new-001',
      email: 'test@example.com',
      phoneNumber: '+1234567890',
      registrationMethod: 'email',
      isGuest: false,
    };

    await eventBus.emitEvent(
      AUTH_EVENT_TYPES.USER_REGISTERED,
      'auth',
      userPayload,
      'tenant-abc',
      { id: 'system', role: 'system' },
      { correlationId: 'corr-test-002' },
    );

    await new Promise((resolve) => setTimeout(resolve, 200));

    // Test 3: Manual envelope creation
    console.log('\n📝 Test 3: Manual envelope creation');
    console.log('-'.repeat(50));

    const manualEnvelope = eventBus.createEnvelope<ClaimCreatedPayload>(
      CLAIM_EVENT_TYPES.CREATED,
      'claims',
      {
        claimId: 'CLAIM-MANUAL-001',
        createdBy: 'user-456',
        status: 'submitted',
      },
      'tenant-xyz',
      { id: 'user-456', role: 'admin' },
    );

    console.log('Created envelope:');
    console.log(`   ID: ${manualEnvelope.id}`);
    console.log(`   Type: ${manualEnvelope.type}`);
    console.log(`   Source: ${manualEnvelope.source}`);
    console.log(`   Tenant: ${manualEnvelope.tenantId}`);
    console.log(`   Payload: ${JSON.stringify(manualEnvelope.payload, null, 2)}`);

    await eventBus.emit(manualEnvelope);
    await new Promise((resolve) => setTimeout(resolve, 200));

    console.log('\n✅ All tests completed successfully!');
    console.log('=' .repeat(50));
  } catch (error) {
    console.error('❌ Test failed:', error);
    throw error;
  } finally {
    await module.close();
  }
}

// Run tests
if (require.main === module) {
  runTests()
    .then(() => {
      console.log('\n✨ Done!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('💥 Error:', error);
      process.exit(1);
    });
}

export { runTests };

