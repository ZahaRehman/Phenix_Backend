export interface EmailJobData {
  to: string;
  subject: string;
  html: string;
  options?: {
    from?: string | { email: string; name?: string };
    replyTo?: string | { email: string; name?: string };
    cc?: string[];
    bcc?: string[];
  };
}
