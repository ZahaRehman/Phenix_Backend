#!/usr/bin/env ts-node

import 'tsconfig-paths/register';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { IKeycloakService } from '../modules/auth/keycloak/keycloak.interface';
import { EmailService } from '../shared/email/email.service';
import { UserCredentialsEmail } from '../shared/email/templates/user-credentials-email';

async function runSeeder() {
  const email = process.argv[2] || 'superadmin@example.com';
  const password = process.argv[3] || 'admin123';
  const firstName = process.argv[4] || 'Super';
  const lastName = process.argv[5] || 'Admin';
  const roleName = 'admin';

  console.log('Starting Keycloak User Seeder');
  console.log('='.repeat(60));
  console.log(`Email: ${email}`);
  console.log(`Password: ${password.length > 0 ? '***' : '(empty)'}`);
  console.log(`First Name: ${firstName}`);
  console.log(`Last Name: ${lastName}`);
  console.log(`Role: ${roleName}`);
  console.log('='.repeat(60));
  console.log('');

  const app = await NestFactory.createApplicationContext(AppModule);

  try {
    const keycloakService = app.get<IKeycloakService>('IKeycloakService');
    const emailService = app.get(EmailService);

    console.log('Step 1: Checking if user already exists...');
    const existingUser = await keycloakService.findUserByEmail(email);

    if (existingUser) {
      console.log(`User with email ${email} already exists`);
      console.log(`User ID: ${existingUser.id}`);
      console.log('');

      console.log('Step 2: Assigning admin realm role to existing user...');
      try {
        await keycloakService.assignRealmRole(existingUser.id, roleName);
        console.log(`Successfully assigned "${roleName}" role to existing user`);
        console.log('');
        console.log('='.repeat(60));
        console.log('Seeder completed successfully!');
        console.log('='.repeat(60));
        console.log(`User: ${email}`);
        console.log(`Role "${roleName}" assigned`);
        return;
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        console.log(`Failed to assign role: ${errorMsg}`);
        throw error;
      }
    } else {
      console.log('User does not exist, proceeding with creation');
      console.log('');
    }

    console.log('Step 2: Creating user in Keycloak...');
    let userId: string;
    try {
      userId = await keycloakService.createUser({
        email,
        password,
        firstName,
        lastName,
        emailVerified: true,
      });
      console.log(`User created successfully`);
      console.log(`User ID: ${userId}`);
      console.log('');
    } catch (error: any) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.log(`Failed to create user: ${errorMsg}`);

      if (errorMsg.includes('already exists') || errorMsg.includes('409')) {
        console.log('User was created by another process, fetching user ID...');
        const user = await keycloakService.findUserByEmail(email);
        if (!user || !user.id) {
          throw new Error('Failed to find user after creation');
        }
        userId = user.id;
        console.log(`Found user with ID: ${userId}`);
        console.log('');
      } else {
        throw error;
      }
    }

    console.log(`Step 3: Assigning "${roleName}" realm role to user...`);
    try {
      await keycloakService.assignRealmRole(userId, roleName);
      console.log(`Successfully assigned "${roleName}" role`);
      console.log('');
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.log(`Failed to assign role: ${errorMsg}`);
      throw error;
    }

    console.log('Step 4: Sending credentials email...');
    try {
      const emailHtml = UserCredentialsEmail({
        firstName,
        lastName,
        email,
        password,
      });

      const recipientEmail = 'awaisullah.dev@gmail.com'; //hardcoded email for testing
      await emailService.sendRawEmail(recipientEmail, 'Your Account Credentials', emailHtml);
      console.log(`Credentials email sent successfully to ${recipientEmail}`);
      console.log('');
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      console.log(`Failed to send email: ${errorMsg}`);
      console.log('Continuing despite email failure...');
      console.log('');
    }

    console.log('='.repeat(60));
    console.log('Seeder completed successfully!');
    console.log('='.repeat(60));
    console.log(`User created: ${email}`);
    console.log(`User ID: ${userId}`);
    console.log(`Role "${roleName}" assigned`);
    console.log('Credentials email sent');
  } catch (error) {
    console.error('\nFatal error during seeding:');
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

if (require.main === module) {
  runSeeder().catch((error) => {
    console.error('Unhandled error:', error);
    process.exit(1);
  });
}

export { runSeeder };
