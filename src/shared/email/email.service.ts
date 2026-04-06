import {
  Injectable,
  Inject,
  Logger,
  BadRequestException,
  InternalServerErrorException,
  ServiceUnavailableException,
  Optional,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { ConfigService } from '@nestjs/config';
import { isEmail } from 'class-validator';
import { EmailPort } from './email.interface';
import { SendOptions } from './types/email.types';
import { EmailJobData } from './types/email-queue.types';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly useQueue: boolean;

  constructor(
    @Inject('EmailPort') private readonly emailPort: EmailPort,
    @Optional() @InjectQueue('email') private readonly emailQueue?: Queue,
    private readonly configService: ConfigService = new ConfigService(),
  ) {
    this.useQueue = this.configService.get<boolean>('EMAIL_QUEUE_ENABLED', false);
  }

  async sendRawEmail(
    to: string,
    subject: string,
    html: string,
    options?: SendOptions,
  ): Promise<void> {
    if (!to || !to.trim()) {
      throw new BadRequestException('Email address is required');
    }

    if (!isEmail(to)) {
      throw new BadRequestException(`Invalid email address: ${to}`);
    }

    if (!subject || !subject.trim()) {
      throw new BadRequestException('Email subject is required');
    }

    if (!html || !html.trim()) {
      throw new BadRequestException('Email HTML content is required');
    }

    if (this.useQueue && this.emailQueue) {
      await this.emailQueue.add('send', {
        to,
        subject: subject.trim(),
        html,
        options,
      } as EmailJobData);
      return;
    }

    const result = await this.emailPort.send(to, subject.trim(), html, options);

    if (!result.success) {
      this.logger.error('Failed to send email', {
        to,
        subject,
        error: result.error,
      });

      if (result.error?.includes('rate limit')) {
        throw new ServiceUnavailableException(
          'Email service is temporarily unavailable. Please try again later.',
        );
      }

      throw new InternalServerErrorException(
        `Failed to send email: ${result.error || 'Unknown error'}`,
      );
    }
  }
}
