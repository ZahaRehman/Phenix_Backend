import { SendOptions, SendResult } from './types/email.types';

export interface EmailPort {
  send(to: string, subject: string, html: string, options?: SendOptions): Promise<SendResult>;
}
