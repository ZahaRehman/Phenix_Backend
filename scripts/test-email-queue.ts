
import 'tsconfig-paths/register';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { EmailService } from '../src/shared/email/email.service';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bull';
import { getQueueToken } from '@nestjs/bull';

interface TestResult {
  name: string;
  success: boolean;
  error?: string;
  details?: string;
}

async function getQueueStats(queue: Queue | undefined): Promise<string> {
  if (!queue) {
    return 'Queue not available';
  }

  try {
    const [waiting, active, completed, failed, delayed] = await Promise.all([
      queue.getWaitingCount(),
      queue.getActiveCount(),
      queue.getCompletedCount(),
      queue.getFailedCount(),
      queue.getDelayedCount(),
    ]);

    return `Waiting: ${waiting}, Active: ${active}, Completed: ${completed}, Failed: ${failed}, Delayed: ${delayed}`;
  } catch (error) {
    return `Error getting stats: ${error instanceof Error ? error.message : String(error)}`;
  }
}

async function waitForQueueJobs(queue: Queue | undefined, timeout = 10000): Promise<void> {
  if (!queue) {
    return;
  }

  const startTime = Date.now();
  while (Date.now() - startTime < timeout) {
    const [waiting, active] = await Promise.all([
      queue.getWaitingCount(),
      queue.getActiveCount(),
    ]);

    if (waiting === 0 && active === 0) {
      return;
    }

    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}

async function testEmailService() {
  const testEmail = process.argv[2];
  const testBoth = process.argv.includes('--both');

  if (!testEmail) {
    console.error('❌ Error: Email address is required');
    console.log('\nUsage:');
    console.log('  # Test direct sending (queue disabled)');
    console.log('  ts-node scripts/test-email-queue.ts your-email@example.com');
    console.log('\n  # Test queued sending (queue enabled)');
    console.log('  EMAIL_QUEUE_ENABLED=true ts-node scripts/test-email-queue.ts your-email@example.com');
    console.log('\n  # Test both modes');
    console.log('  ts-node scripts/test-email-queue.ts your-email@example.com --both');
    process.exit(1);
  }

  console.log('📧 Starting Comprehensive Email & Queue Tests\n');
  console.log('='.repeat(70));
  console.log(`📮 Test Email: ${testEmail}\n`);

  const app = await NestFactory.createApplicationContext(AppModule);
  const emailService = app.get(EmailService);
  const configService = app.get(ConfigService);
  let emailQueue: Queue | undefined;

  try {
    const queueToken = getQueueToken('email');
    emailQueue = app.get<Queue>(queueToken, { strict: false });
  } catch (error) {
    // Queue might not be available
    emailQueue = undefined;
  }

  const queueEnabled = configService.get<boolean>('EMAIL_QUEUE_ENABLED', false);
  const hasQueue = emailQueue !== undefined;

  console.log('📋 Configuration:');
  console.log(`   Queue Enabled: ${queueEnabled ? '✅ YES' : '❌ NO'}`);
  console.log(`   Queue Available: ${hasQueue ? '✅ YES' : '❌ NO'}`);
  console.log(`   Test Mode: ${testBoth ? 'BOTH (Direct + Queue)' : queueEnabled ? 'QUEUE' : 'DIRECT'}`);
  console.log('');

  const results: TestResult[] = [];

  // Test function
  const runTest = async (
    testName: string,
    testFn: () => Promise<void>,
    mode: 'direct' | 'queue',
  ): Promise<TestResult> => {
    console.log(`📝 ${testName} (${mode.toUpperCase()} mode)`);
    console.log('-'.repeat(70));

    const initialQueueStats = hasQueue ? await getQueueStats(emailQueue) : 'N/A';

    try {
      await testFn();

      // Wait a bit for queue processing if queue is enabled
      if (queueEnabled && hasQueue) {
        console.log('   ⏳ Waiting for queue to process...');
        await waitForQueueJobs(emailQueue, 15000);

        const finalQueueStats = await getQueueStats(emailQueue);
        console.log(`   📊 Queue Stats: ${finalQueueStats}`);
      }

      console.log(`   ✅ ${testName} completed successfully`);
      return {
        name: `${testName} (${mode})`,
        success: true,
        details: queueEnabled && hasQueue ? `Queue Stats: ${await getQueueStats(emailQueue)}` : undefined,
      };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.log(`   ❌ Failed: ${errorMsg}`);
      return {
        name: `${testName} (${mode})`,
        success: false,
        error: errorMsg,
      };
    }
  };

  // Test scenarios
  const testScenarios = [
    {
      name: 'Welcome Email',
      fn: () =>
        emailService.sendWelcomeEmail(
          testEmail,
          'Test User',
          'This is a test welcome email from Phenix!',
        ),
    },
    {
      name: 'Verification Email',
      fn: () => emailService.sendVerificationEmail(testEmail, '123456'),
    },
    {
      name: 'Password Reset Email',
      fn: () => emailService.sendPasswordResetEmail(testEmail, 'RESET-TOKEN-ABC123'),
    },
    {
      name: 'Raw HTML Email',
      fn: () =>
        emailService.sendRawEmail(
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
        ),
    },
  ];

  // Run tests based on mode
  if (testBoth) {
    console.log('\n⚠️  Note: To test both modes, run the script twice:');
    console.log('   1. EMAIL_QUEUE_ENABLED=false ts-node scripts/test-email-queue.ts <email>');
    console.log('   2. EMAIL_QUEUE_ENABLED=true ts-node scripts/test-email-queue.ts <email>');
    console.log('\n   The --both flag requires restarting with different env vars.\n');
  }

  // Run tests in current mode
  for (const scenario of testScenarios) {
    const result = await runTest(
      scenario.name,
      scenario.fn,
      queueEnabled && hasQueue ? 'queue' : 'direct',
    );
    results.push(result);
    console.log('');
    await new Promise((resolve) => setTimeout(resolve, 1000)); // Delay between emails
  }

  // Final queue stats
  if (hasQueue) {
    console.log('='.repeat(70));
    console.log('📊 Final Queue Statistics');
    console.log('='.repeat(70));
    console.log(await getQueueStats(emailQueue));
    console.log('');

    // Get recent jobs
    try {
      if (!emailQueue) {
        throw new Error('Queue not available');
      }

      const [completed, failed] = await Promise.all([
        emailQueue.getJobs(['completed'], 0, 4),
        emailQueue.getJobs(['failed'], 0, 4),
      ]);

      if (completed.length > 0) {
        console.log(`✅ Completed Jobs (last ${completed.length}):`);
        completed.forEach((job, idx) => {
          console.log(`   ${idx + 1}. Job ${job.id} - ${job.data.to || 'N/A'}`);
        });
        console.log('');
      }

      if (failed.length > 0) {
        console.log(`❌ Failed Jobs (last ${failed.length}):`);
        failed.forEach((job, idx) => {
          console.log(`   ${idx + 1}. Job ${job.id} - ${job.data.to || 'N/A'}`);
          if (job.failedReason) {
            console.log(`      Error: ${job.failedReason}`);
          }
        });
        console.log('');
      }
    } catch (error) {
      console.log(`⚠️  Could not retrieve job details: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  // Summary
  console.log('='.repeat(70));
  console.log('📊 Test Summary');
  console.log('='.repeat(70));
  const successCount = results.filter((r) => r.success).length;
  const totalCount = results.length;

  results.forEach((result) => {
    const icon = result.success ? '✅' : '❌';
    console.log(`${icon} ${result.name}`);
    if (result.details) {
      console.log(`   ${result.details}`);
    }
    if (!result.success && result.error) {
      console.log(`   Error: ${result.error}`);
    }
  });

  console.log('');
  console.log(`Total: ${successCount}/${totalCount} tests passed`);

  if (successCount === totalCount) {
    console.log('\n🎉 All email tests completed successfully!');
    console.log(`📬 Check your inbox at ${testEmail} to verify the emails were received.`);
    if (queueEnabled && hasQueue) {
      console.log('\n💡 Queue Mode: Emails are processed asynchronously.');
      console.log('   Check the application logs to see queue processing details.');
    }
  } else {
    console.log('\n⚠️  Some tests failed. Check the errors above.');
    process.exit(1);
  }
}

testEmailService().catch((error) => {
  console.error('\n❌ Fatal error during email testing:');
  console.error(error instanceof Error ? error.stack : String(error));
  process.exit(1);
});

