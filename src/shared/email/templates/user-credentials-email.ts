export interface UserCredentialsEmailProps {
  firstName?: string;
  lastName?: string;
  email: string;
  password: string;
  loginUrl?: string;
  subject?: string;
}

export function UserCredentialsEmail(props: UserCredentialsEmailProps): string {
  const {
    firstName = '',
    lastName = '',
    email,
    password,
    loginUrl = 'http://localhost:3000/login',
    subject = 'Your Account Credentials',
  } = props;

  const fullName = [firstName, lastName].filter(Boolean).join(' ') || 'there';

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
</head>
<body style="background-color: #f6f9fc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Ubuntu, sans-serif; margin: 0; padding: 0;">
  <table role="presentation" style="width: 100%; border-collapse: collapse;">
    <tr>
      <td style="padding: 20px 0;">
        <table role="presentation" style="width: 600px; margin: 0 auto; background-color: #ffffff; border-collapse: collapse;">
          <tr>
            <td style="padding: 40px 30px;">
              <h1 style="font-size: 24px; line-height: 1.3; font-weight: 700; color: #484848; margin: 0 0 24px;">Hello ${fullName}!</h1>
              <p style="font-size: 16px; line-height: 1.6; color: #484848; margin: 0 0 16px;">Your account has been created successfully. Please find your login credentials below:</p>
              <table role="presentation" style="width: 100%; border-collapse: collapse; margin: 24px 0; background-color: #f8f9fa; border-radius: 4px; padding: 20px;">
                <tr>
                  <td>
                    <p style="font-size: 14px; line-height: 1.6; color: #8898aa; margin: 0 0 8px;"><strong>Email:</strong></p>
                    <p style="font-size: 16px; line-height: 1.6; color: #484848; margin: 0 0 16px; font-family: monospace;">${email}</p>
                    <p style="font-size: 14px; line-height: 1.6; color: #8898aa; margin: 0 0 8px;"><strong>Password:</strong></p>
                    <p style="font-size: 16px; line-height: 1.6; color: #484848; margin: 0; font-family: monospace;">${password}</p>
                  </td>
                </tr>
              </table>
              <p style="font-size: 16px; line-height: 1.6; color: #484848; margin: 24px 0 16px;">Click the button below to log in to your account:</p>
              <table role="presentation" style="width: 100%; border-collapse: collapse; margin: 24px 0;">
                <tr>
                  <td style="text-align: center;">
                    <a href="${loginUrl}" style="display: inline-block; padding: 14px 32px; background-color: #007bff; color: #ffffff; text-decoration: none; border-radius: 4px; font-size: 16px; font-weight: 600;">Log In</a>
                  </td>
                </tr>
              </table>
              <p style="font-size: 14px; line-height: 1.6; color: #8898aa; margin: 24px 0 0;">For security reasons, please change your password after your first login.</p>
              <p style="font-size: 14px; line-height: 1.6; color: #8898aa; margin: 32px 0 0;">Best regards,<br />The Phenix Team</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}
