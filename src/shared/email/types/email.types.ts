export interface EmailAddress {
  email: string;
  name?: string;
}

export interface SendOptions {
  from?: EmailAddress | string;
  replyTo?: EmailAddress | string;
  cc?: EmailAddress[] | string[];
  bcc?: EmailAddress[] | string[];
  attachments?: Array<{
    filename: string;
    content: Buffer | string;
    contentType?: string;
  }>;
}

export interface SendResult {
  messageId: string;
  success: boolean;
  error?: string;
}
