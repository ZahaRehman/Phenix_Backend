import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

@Injectable()
export class PasswordEncryptionService {
  private readonly algorithm = 'aes-256-gcm';
  private readonly keyLength = 32;
  private readonly ivLength = 16;
  private readonly tagLength = 16;

  constructor(private readonly configService: ConfigService) {}

  encrypt(plaintext: string): string {
    const key = this.getEncryptionKey();
    const iv = crypto.randomBytes(this.ivLength);
    const cipher = crypto.createCipheriv(this.algorithm, key, iv);

    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const tag = cipher.getAuthTag();

    const combined = Buffer.concat([iv, Buffer.from(tag), Buffer.from(encrypted, 'hex')]);

    return combined.toString('base64');
  }

  decrypt(encryptedData: string): string {
    const key = this.getEncryptionKey();
    const combined = Buffer.from(encryptedData, 'base64');

    const iv = combined.slice(0, this.ivLength);
    const tag = combined.slice(this.ivLength, this.ivLength + this.tagLength);
    const encrypted = combined.slice(this.ivLength + this.tagLength);

    const decipher = crypto.createDecipheriv(this.algorithm, key, iv);
    decipher.setAuthTag(tag);

    let decrypted = decipher.update(encrypted);
    decrypted = Buffer.concat([decrypted, decipher.final()]);

    return decrypted.toString('utf8');
  }

  private getEncryptionKey(): Buffer {
    const secret =
      this.configService.get<string>('ENCRYPTION_KEY') ||
      this.configService.get<string>('auth.secret') ||
      this.configService.get<string>('JWT_SECRET');

    if (!secret) {
      throw new Error(
        'ENCRYPTION_KEY, auth.secret, or JWT_SECRET must be configured. ' +
          'ENCRYPTION_KEY is recommended for password encryption.',
      );
    }

    return crypto.createHash('sha256').update(secret).digest().slice(0, this.keyLength);
  }
}
