export interface ClaimAccessEmailProps {
  claimantName?: string;
  firstName?: string;
  claimId: string;
  accessLink: string;
  expiresInDays?: number;
  subject?: string;
}

export function ClaimAccessEmail(props: ClaimAccessEmailProps): string {
  const {
    claimantName = 'there',
    firstName,
    claimId,
    accessLink,
    expiresInDays = 7,
    subject = 'Access Your Insurance Claim',
  } = props;

  // Extract first name if not provided
  const extractedFirstName = firstName || (claimantName ? claimantName.trim().split(/\s+/)[0] : '');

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
              <h1 style="font-size: 24px; line-height: 1.3; font-weight: 700; color: #484848; margin: 0 0 24px;">Hello ${claimantName}!</h1>
              <p style="font-size: 16px; line-height: 1.6; color: #484848; margin: 0 0 16px;">Your insurance claim has been created successfully.</p>
              <p style="font-size: 16px; line-height: 1.6; color: #484848; margin: 0 0 16px;"><strong>Claim ID:</strong> ${claimId}</p>
              <div style="background-color: #f8f9fa; border-left: 4px solid #007bff; padding: 16px; margin: 24px 0; border-radius: 4px;">
                <p style="font-size: 15px; line-height: 1.6; color: #484848; margin: 0 0 8px; font-weight: 600;">Important: Validation Required</p>
                <p style="font-size: 14px; line-height: 1.6; color: #484848; margin: 0;">To access your claim, you will need to provide your <strong>First Name</strong> and <strong>Claim ID</strong> for validation:</p>
                <ul style="font-size: 14px; line-height: 1.8; color: #484848; margin: 12px 0 0 20px; padding: 0;">
                  <li><strong>First Name:</strong> ${extractedFirstName}</li>
                  <li><strong>Claim ID:</strong> ${claimId}</li>
                </ul>
              </div>
              <p style="font-size: 16px; line-height: 1.6; color: #484848; margin: 0 0 24px;">Click the button below to access your claim and continue with the process:</p>
              <table role="presentation" style="width: 100%; border-collapse: collapse; margin: 24px 0;">
                <tr>
                  <td style="text-align: center;">
                    <a href="${accessLink}" style="display: inline-block; padding: 14px 32px; background-color: #007bff; color: #ffffff; text-decoration: none; border-radius: 4px; font-size: 16px; font-weight: 600;">Access Your Claim</a>
                  </td>
                </tr>
              </table>
              <p style="font-size: 14px; line-height: 1.6; color: #8898aa; margin: 24px 0 0;">This link will expire in ${expiresInDays} days. If you have any questions, please contact our support team.</p>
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
