import type { EmailTemplate } from "./emailTemplate";

/** Names are typed in by hand, so they can't be trusted inside HTML. */
function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

type GuestInviteEmailParams = {
  firstName: string;
  inviterName: string;
  signInUrl: string;
  /** Already formatted, e.g. "April 9, 2027". */
  expiresOn: string;
};

/** Tells a one-time guest they can look at the building's documents. */
export const guestInviteEmail = (
  params: GuestInviteEmailParams,
): EmailTemplate => {
  const firstName = escapeHtml(params.firstName);
  const inviterName = escapeHtml(params.inviterName);
  const { signInUrl, expiresOn } = params;

  return {
    html: `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>One-time access to Skybox Lofts</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
  <table role="presentation" bgcolor="#f5f5f5" style="width: 100%; border-collapse: collapse; background-color: #f5f5f5;">
    <tr>
      <td align="center" bgcolor="#f5f5f5" style="padding: 40px 0; background-color: #f5f5f5;">
        <table role="presentation" bgcolor="#ffffff" style="width: 600px; max-width: 100%; border-collapse: collapse; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
          <tr>
            <td bgcolor="#ffffff" style="padding: 40px 30px; background-color: #ffffff;">
              <div style="text-align: center; margin-bottom: 32px;">
                <img src="https://skybox-lofts.com/text_logo.png" alt="Skybox Lofts" style="width: 280px; max-width: 100%; height: auto;" />
              </div>
              <h1 style="margin: 0 0 20px; font-size: 24px; font-weight: 600; color: #171717;">Hello ${firstName},</h1>

              <p style="margin: 0 0 16px; font-size: 16px; line-height: 24px; color: #525252;">
                ${inviterName} from the Skybox Lofts board has given you <strong style="color: #171717;">one-time access</strong> to the building's resident website, so you can look through documents like financials, policies and meeting minutes.
              </p>

              <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #525252;">
                You don't need an account or a password. Just use the button below.
              </p>

              <table role="presentation" bgcolor="#f5f5f5" style="width: 100%; border-collapse: separate; background-color: #f5f5f5; border-radius: 12px; font-size: 15px; line-height: 22px; color: #525252;">
                <tr>
                  <td colspan="2" style="padding: 20px 22px 12px; font-weight: 600; color: #171717;">Before you sign in</td>
                </tr>
                <tr>
                  <td style="width: 28px; vertical-align: top; padding: 0 0 10px 22px; color: #059669; font-weight: 700;">1</td>
                  <td style="padding: 0 22px 10px 0;">This link signs you in <strong style="color: #171717;">once</strong>. Please don't forward this email.</td>
                </tr>
                <tr>
                  <td style="width: 28px; vertical-align: top; padding: 0 0 10px 22px; color: #059669; font-weight: 700;">2</td>
                  <td style="padding: 0 22px 10px 0;">After you sign in, you can use the website for <strong style="color: #171717;">7 days</strong>. Use the same browser to come back during that time.</td>
                </tr>
                <tr>
                  <td style="width: 28px; vertical-align: top; padding: 0 0 20px 22px; color: #059669; font-weight: 700;">3</td>
                  <td style="padding: 0 22px 20px 0;">If you don't use it, this invitation expires on <strong style="color: #171717;">${expiresOn}</strong>.</td>
                </tr>
              </table>

              <table role="presentation" style="width: 100%; border-collapse: collapse; margin: 32px 0;">
                <tr>
                  <td align="center">
                    <a href="${signInUrl}" style="display: inline-block; padding: 12px 32px; font-size: 16px; font-weight: 600; color: #ffffff; background-color: #059669; text-decoration: none; border-radius: 12px; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);">View Building Documents</a>
                  </td>
                </tr>
              </table>

              <p style="margin: 0 0 8px; font-size: 14px; line-height: 20px; color: #737373;">
                Or copy and paste this link into your browser:
              </p>
              <p style="margin: 0 0 28px; font-size: 14px; line-height: 20px; color: #059669; word-break: break-all;">
                ${signInUrl}
              </p>

              <p style="margin: 0 0 10px; padding-top: 20px; border-top: 1px solid #e5e5e5; font-size: 14px; line-height: 20px; color: #737373;">
                Need more time, or did the link stop working? Reply to this email and ${inviterName} will get it.
              </p>
              <p style="margin: 0; font-size: 14px; line-height: 20px; color: #737373; font-style: italic;">
                Not expecting this? You can safely ignore this email. Nothing happens unless the link is used.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`,
    debugMessage: `
========================================
GUEST INVITE EMAIL
========================================
Name: ${params.firstName}
Invited by: ${params.inviterName}
Sign-In URL: ${signInUrl}
========================================
  `,
  };
};
