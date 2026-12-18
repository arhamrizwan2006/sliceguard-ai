export interface OtpEmailContent {
  subject: string;
  html: string;
  text: string;
}

interface TemplateMeta {
  subject: string;
  badgeText: string;
  badgeBg: string;
  badgeBorder: string;
  badgeColor: string;
  heading: string;
  intro: string;
}

function getTemplateMeta(type: string): TemplateMeta {
  if (type === "forget-password") {
    return {
      subject: "Reset your SliceGuard AI password",
      badgeText: "PASSWORD RESET REQUEST",
      badgeBg: "#FEF2F2",
      badgeBorder: "#FECACA",
      badgeColor: "#B91C1C",
      heading: "Reset your SliceGuard AI password",
      intro:
        "We received a request to reset the password for your SliceGuard AI account. Enter the 6-digit code below to set a new password:",
    };
  }

  if (type === "sign-in") {
    return {
      subject: "Your SliceGuard AI sign-in code",
      badgeText: "ONE-TIME SIGN-IN CODE",
      badgeBg: "#F1F5F9",
      badgeBorder: "#CBD5E1",
      badgeColor: "#0F172A",
      heading: "Sign in to SliceGuard AI",
      intro:
        "Use the 6-digit one-time code below to sign in to your SliceGuard AI account:",
    };
  }

  return {
    subject: "Verify your SliceGuard AI email",
    badgeText: "ACCOUNT VERIFICATION",
    badgeBg: "#ECFDF5",
    badgeBorder: "#A7F3D0",
    badgeColor: "#047857",
    heading: "Verify your SliceGuard AI email",
    intro:
      "Use the 6-digit code below to verify your email address and finish activating your SliceGuard AI account:",
  };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildOtpEmailTemplate(
  type: string,
  otp: string
): OtpEmailContent {
  const meta = getTemplateMeta(type);
  const safeOtp = escapeHtml(otp.trim());

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(meta.subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F172A;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F8FAFC;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:520px;background-color:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="height:5px;background:linear-gradient(90deg,#EA580C 0%,#DC2626 100%);font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            <tr>
              <td style="padding:28px 28px 24px 28px;">
                <p style="margin:0 0 18px 0;font-size:15px;font-weight:700;color:#0F172A;letter-spacing:-0.01em;">
                  SliceGuard AI
                </p>
                <span style="display:inline-block;padding:5px 11px;border-radius:999px;background-color:${meta.badgeBg};border:1px solid ${meta.badgeBorder};color:${meta.badgeColor};font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">
                  ${escapeHtml(meta.badgeText)}
                </span>
                <h1 style="margin:16px 0 10px 0;font-size:22px;line-height:1.3;font-weight:700;color:#0F172A;">
                  ${escapeHtml(meta.heading)}
                </h1>
                <p style="margin:0 0 24px 0;font-size:14px;line-height:1.6;color:#475569;">
                  ${escapeHtml(meta.intro)}
                </p>

                <div style="text-align:center;margin:0 0 12px 0;">
                  <div style="display:inline-block;padding:16px 24px;background-color:#FFF7ED;border:1px dashed #EA580C;border-radius:12px;color:#0F172A;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,'Courier New',monospace;font-size:32px;font-weight:700;letter-spacing:8px;line-height:1.2;user-select:all;-webkit-user-select:all;">
                    ${safeOtp}
                  </div>
                </div>
                <p style="margin:0 0 24px 0;text-align:center;font-size:12px;line-height:1.5;color:#64748B;">
                  Click or double-click the code above to select all 6 digits &bull; Expires in 10 minutes
                </p>

                <hr style="border:none;border-top:1px solid #E2E8F0;margin:0 0 18px 0;" />
                <p style="margin:0;font-size:12px;line-height:1.55;color:#64748B;">
                  If you didn't request this, you can safely ignore this email — your account remains unchanged.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const text = [
    `SliceGuard AI — ${meta.badgeText}`,
    ``,
    meta.heading,
    ``,
    meta.intro,
    ``,
    otp.trim(),
    ``,
    `This code expires in 10 minutes.`,
    ``,
    `If you didn't request this, you can safely ignore this email — your account remains unchanged.`,
  ].join("\n");

  return { subject: meta.subject, html, text };
}
