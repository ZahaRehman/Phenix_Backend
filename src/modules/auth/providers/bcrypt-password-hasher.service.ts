import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PasswordHasher } from './password-hasher.provider';
import { AUTH_CONSTANTS } from '../constants/auth.constants';

@Injectable()
export class BcryptPasswordHasher extends PasswordHasher {
  private readonly logger = new Logger(BcryptPasswordHasher.name);

  async hash(plainPassword: string): Promise<string> {
    if (!plainPassword || typeof plainPassword !== 'string') {
      throw new BadRequestException('Password is required');
    }

    console.log('plainPassword-------------------------->');

    try {
      return await bcrypt.hash(plainPassword, AUTH_CONSTANTS.PASSWORD.SALT_ROUNDS);
    } catch (error) {
      this.logger.error('Password hashing failed', {
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });

      throw new BadRequestException('Failed to process password. Please try again.');
    }
  }

  async compare(plainPassword: string, hash: string): Promise<boolean> {
    if (!plainPassword || typeof plainPassword !== 'string') {
      return false;
    }

    if (!hash || typeof hash !== 'string') {
      return false;
    }

    try {
      return await bcrypt.compare(plainPassword, hash);
    } catch (error) {
      this.logger.error('Password comparison failed', {
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });

      return false;
    }
  }
}
