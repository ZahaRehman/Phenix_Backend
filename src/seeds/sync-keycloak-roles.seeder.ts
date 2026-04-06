#!/usr/bin/env ts-node

/**
 * Keycloak Roles Sync Script
 *
 * This script syncs realm roles from Keycloak to the tenant database for an existing user.
 * Run with: npm run seed:sync-roles (or ts-node src/seeds/sync-keycloak-roles.seeder.ts)
 *
 * Usage:
 *   ts-node src/seeds/sync-keycloak-roles.seeder.ts <tenant-slug> <email>
 *   npm run seed:sync-roles <tenant-slug> <email>
 *
 * Example:
 *   npm run seed:sync-roles demo-insurance yala@example.com
 */

import 'tsconfig-paths/register';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { IKeycloakSyncService } from '../modules/auth/keycloak/keycloak-sync.interface';
import { IKeycloakService } from '../modules/auth/keycloak/keycloak.interface';

async function runSync() {
  const tenantSlug = process.argv[2];
  const email = process.argv[3];

  if (!tenantSlug || !email) {
    console.error('❌ Error: Tenant slug and email are required');
    console.log('\nUsage:');
    console.log('  ts-node src/seeds/sync-keycloak-roles.seeder.ts <tenant-slug> <email>');
    console.log('  npm run seed:sync-roles <tenant-slug> <email>');
    console.log('\nExample:');
    console.log('  npm run seed:sync-roles demo-insurance yala@example.com');
    process.exit(1);
  }

  console.log('🔄 Starting Keycloak Roles Sync\n');
  console.log('='.repeat(60));
  console.log(`🏢 Tenant: ${tenantSlug}`);
  console.log(`📧 Email: ${email}`);
  console.log('='.repeat(60));
  console.log('');

  const app = await NestFactory.createApplicationContext(AppModule);

  try {
    const keycloakService = app.get<IKeycloakService>('IKeycloakService');
    const keycloakSyncService = app.get<IKeycloakSyncService>('IKeycloakSyncService');

    // Step 1: Find user in Keycloak
    console.log('🔍 Step 1: Finding user in Keycloak...');
    const keycloakUser = await keycloakService.findUserByEmail(email);

    if (!keycloakUser || !keycloakUser.id) {
      console.log(`   ❌ User not found in Keycloak: ${email}`);
      process.exit(1);
    }

    console.log(`   ✅ Found user in Keycloak`);
    console.log(`   📝 Keycloak User ID: ${keycloakUser.id}`);
    console.log('');

    // Step 2: Get realm roles from Keycloak
    console.log('🛡️  Step 2: Getting realm roles from Keycloak...');
    const keycloakRoles = await keycloakService.getUserRealmRoles(keycloakUser.id);
    console.log(
      `   ✅ Found ${keycloakRoles.length} realm role(s): ${keycloakRoles.join(', ') || 'none'}`,
    );
    console.log('');

    // Step 3: Sync user (this will create or update user and sync roles)
    console.log('🔄 Step 3: Syncing user and roles from Keycloak to database...');
    const syncedUser = await keycloakSyncService.syncUserToTenant(
      tenantSlug,
      keycloakUser.id,
      email,
      {
        firstName: keycloakUser.firstName,
        lastName: keycloakUser.lastName,
        emailVerified: keycloakUser.emailVerified ?? false,
      },
    );
    console.log(`   ✅ User synced to database`);
    console.log(`   📝 Database User ID: ${syncedUser.id}`);
    console.log('');

    // Success summary
    console.log('='.repeat(60));
    console.log('🎉 Roles sync completed!');
    console.log('='.repeat(60));
    console.log(`✅ User: ${email}`);
    console.log(`✅ Keycloak Roles: ${keycloakRoles.join(', ') || 'none'}`);
    console.log(`✅ Roles synced to database`);
    console.log('');
    console.log('💡 Tip: The user may need to log out and log back in to see updated roles.');
  } catch (error) {
    console.error('\n❌ Fatal error during role sync:');
    console.error(error instanceof Error ? error.message : String(error));
    if (error instanceof Error && error.stack) {
      console.error('\nStack trace:');
      console.error(error.stack);
    }
    process.exit(1);
  } finally {
    await app.close();
  }
}

// Execute sync if run directly
if (require.main === module) {
  runSync().catch((error) => {
    console.error('❌ Unhandled error:', error);
    process.exit(1);
  });
}

// Export for potential programmatic use
export { runSync };
