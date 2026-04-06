import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import { isEmail } from 'class-validator';
import { EmailPort } from '../email.interface';
import { SendOptions, SendResult } from '../types/email.types';

@Injectable()
export class ResendAdapter implements EmailPort {
  private readonly logger = new Logger(ResendAdapter.name);
  private readonly resend: Resend;
  private readonly defaultFrom: string;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get<string>('RESEND_API_KEY');
    if (!apiKey) {
      throw new Error('RESEND_API_KEY is required');
    }

    this.resend = new Resend(apiKey);
    this.defaultFrom =
      this.configService.get<string>('RESEND_FROM_EMAIL') || 'no-reply@ayla-app.com';
  }

  async send(
    to: string,
    subject: string,
    html: string,
    options?: SendOptions,
  ): Promise<SendResult> {
    if (!to || !to.trim()) {
      throw new BadRequestException('Email address (to) is required');
    }

    if (!isEmail(to)) {
      throw new BadRequestException(`Invalid email address: ${to}`);
    }

    if (!subject || !subject.trim()) {
      throw new BadRequestException('Email subject is required');
    }

    try {
      const from = this.formatEmailAddress(options?.from || this.defaultFrom);

      if (from && !isEmail(this.extractEmailFromAddress(from))) {
        throw new BadRequestException(`Invalid sender email address: ${from}`);
      }

      const result = await this.resend.emails.send({
        from,
        to,
        subject: subject.trim(),
        html,
        replyTo: options?.replyTo ? this.formatEmailAddress(options.replyTo) : undefined,
        cc: options?.cc ? options.cc.map((addr) => this.formatEmailAddress(addr)) : undefined,
        bcc: options?.bcc ? options.bcc.map((addr) => this.formatEmailAddress(addr)) : undefined,
        attachments: options?.attachments?.map((att) => ({
          filename: att.filename,
          content: att.content,
          contentType: att.contentType,
        })),
      });

      if (result.error) {
        this.logger.error('Resend API error', { error: result.error });

        const errorMessage = result.error.message || '';
        const errorStatus = (result.error as any)?.statusCode;

        if (errorStatus === 429 || errorMessage.toLowerCase().includes('rate limit')) {
          return {
            messageId: '',
            success: false,
            error: 'Rate limit exceeded. Please try again later.',
          };
        }

        if (errorStatus === 403 || errorMessage.toLowerCase().includes('forbidden')) {
          return {
            messageId: '',
            success: false,
            error: errorMessage || 'Email sending forbidden. Please verify your domain.',
          };
        }

        return {
          messageId: '',
          success: false,
          error: errorMessage || 'Unknown error',
        };
      }

      return {
        messageId: result.data?.id || '',
        success: true,
      };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      this.logger.error('Failed to send email', {
        to,
        subject,
        error: error instanceof Error ? error.message : String(error),
      });
      return {
        messageId: '',
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  private formatEmailAddress(address: string | { email: string; name?: string }): string {
    if (typeof address === 'string') {
      return address;
    }
    return address.name ? `${address.name} <${address.email}>` : address.email;
  }

  private extractEmailFromAddress(address: string): string {
    const match = address.match(/<(.+)>/);
    return match ? match[1] : address;
  }
}
