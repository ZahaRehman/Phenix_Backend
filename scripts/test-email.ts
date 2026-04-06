#!/usr/bin/env ts-node

/**
 * Manual Test Script for Email Module
 *
 * This script tests the email service by sending actual emails via Resend.
 * Run with: npm run test:email (or ts-node scripts/test-email.ts <email-address>)
 *
 * Usage:
 *   ts-node scripts/test-email.ts your-email@example.com
 *   npm run test:email your-email@example.com
 */

import 'tsconfig-paths/register';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { EmailService } from '../src/shared/email/email.service';

async function testEmail() {
  const testEmail = process.argv[2];

  if (!testEmail) {
    console.error('❌ Error: Email address is required');
    console.log('\nUsage:');
    console.log('  ts-node scripts/test-email.ts your-email@example.com');
    console.log('  npm run test:email your-email@example.com');
    process.exit(1);
  }

  console.log('📧 Starting Email Module Tests\n');
  console.log('='.repeat(60));
  console.log(`📮 Test Email: ${testEmail}\n`);

  const app = await NestFactory.createApplicationContext(AppModule);
  const emailService = app.get(EmailService);

  const results: Array<{ name: string; success: boolean; error?: string }> = [];

  try {
    // Test 1: Welcome Email
    console.log('📝 Test 1: Welcome Email');
    console.log('-'.repeat(60));
    try {
      await emailService.sendWelcomeEmail(
        testEmail,
        'Test User',
        'This is a test welcome email from Phenix!',
      );
      console.log('   ✅ Welcome email sent successfully');
      results.push({ name: 'Welcome Email', success: true });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.log(`   ❌ Failed: ${errorMsg}`);
      results.push({ name: 'Welcome Email', success: false, error: errorMsg });
    }
    console.log('');

    // Test 2: Verification Email
    console.log('📝 Test 2: Verification Email');
    console.log('-'.repeat(60));
    try {
      await emailService.sendVerificationEmail(testEmail, '123456');
      console.log('   ✅ Verification email sent successfully');
      results.push({ name: 'Verification Email', success: true });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.log(`   ❌ Failed: ${errorMsg}`);
      results.push({ name: 'Verification Email', success: false, error: errorMsg });
    }
    console.log('');

    // Test 3: Password Reset Email
    console.log('📝 Test 3: Password Reset Email');
    console.log('-'.repeat(60));
    try {
      await emailService.sendPasswordResetEmail(testEmail, 'RESET-TOKEN-ABC123');
      console.log('   ✅ Password reset email sent successfully');
      results.push({ name: 'Password Reset Email', success: true });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.log(`   ❌ Failed: ${errorMsg}`);
      results.push({ name: 'Password Reset Email', success: false, error: errorMsg });
    }
    console.log('');

    // Test 4: Raw HTML Email
    console.log('📝 Test 4: Raw HTML Email');
    console.log('-'.repeat(60));
    try {
      await emailService.sendRawEmail(
        testEmail,
        'Test Raw Email',
        `
        <html>
          <body style="font-family: Arial, sans-serif; padding: 20px;">
            <h1 style="color: #333;">Test Raw Email</h1>
            <p>This is a raw HTML email test from the Phenix email module.</p>
            <p>If you can see this, the raw email functionality is working correctly!</p>
            <hr>
            <p style="color: #666; font-size: 12px;">Sent at ${new Date().toISOString()}</p>
          </body>
        </html>
      `,
      );
      console.log('   ✅ Raw HTML email sent successfully');
      results.push({ name: 'Raw HTML Email', success: true });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.log(`   ❌ Failed: ${errorMsg}`);
      results.push({ name: 'Raw HTML Email', success: false, error: errorMsg });
    }
    console.log('');

    // Summary
    console.log('='.repeat(60));
    console.log('📊 Test Summary');
    console.log('='.repeat(60));
    const successCount = results.filter((r) => r.success).length;
    const totalCount = results.length;

    results.forEach((result) => {
      const icon = result.success ? '✅' : '❌';
      console.log(`${icon} ${result.name}`);
      if (!result.success && result.error) {
        console.log(`   Error: ${result.error}`);
      }
    });

    console.log('');
    console.log(`Total: ${successCount}/${totalCount} tests passed`);

    if (successCount === totalCount) {
      console.log('\n🎉 All email tests completed successfully!');
      console.log(`📬 Check your inbox at ${testEmail} to verify the emails were received.`);
    } else {
      console.log('\n⚠️  Some tests failed. Check the errors above.');
      process.exit(1);
    }
  } catch (error) {
    console.error('\n❌ Fatal error during email testing:');
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  } finally {
    await app.close();
  }
}

testEmail().catch((error) => {
  console.error('❌ Unhandled error:', error);
  process.exit(1);
});

