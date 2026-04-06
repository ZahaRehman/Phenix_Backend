import { Processor, Process } from '@nestjs/bull';
import { Job } from 'bull';
import { Logger, Inject } from '@nestjs/common';
import { EmailPort } from '../email.interface';
import { EmailJobData } from '../types/email-queue.types';

@Processor('email')
export class EmailProcessor {
  private readonly logger = new Logger(EmailProcessor.name);

  constructor(@Inject('EmailPort') private readonly emailPort: EmailPort) {}

  @Process('send')
  async handleSendEmail(job: Job<EmailJobData>) {
    const { to, subject, html, options } = job.data;

    this.logger.debug('Processing email job', {
      jobId: job.id,
      to,
      subject,
    });

    try {
      const result = await this.emailPort.send(to, subject, html, options);

      if (!result.success) {
        this.logger.error('Email job failed', {
          jobId: job.id,
          to,
          error: result.error,
        });
        throw new Error(result.error || 'Failed to send email');
      }

      this.logger.log('Email job completed', {
        jobId: job.id,
        to,
        messageId: result.messageId,
      });

      return { success: true, messageId: result.messageId };
    } catch (error) {
      this.logger.error('Email job error', {
        jobId: job.id,
        to,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }
}
