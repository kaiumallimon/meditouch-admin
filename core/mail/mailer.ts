import fs from "node:fs";
import path from "node:path";
import nodemailer from "nodemailer";

const BRAND_LOGO_CID = "meditouch-logo";

function getBrandLogoAttachments() {
  const logoPath = path.join(process.cwd(), "public", "images", "meditouch-logo.png");
  if (!fs.existsSync(logoPath)) return [];
  return [
    {
      filename: "meditouch-logo.png",
      path: logoPath,
      cid: BRAND_LOGO_CID,
      contentDisposition: "inline" as const,
    },
  ];
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getSmtpConfig() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || "587");
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || user;
  if (!host || !user || !pass || !from) return null;
  return { host, port, user, pass, from };
}

export function isSmtpConfigured(): boolean {
  return getSmtpConfig() !== null;
}

function renderMediTouchEmailLayout(params: {
  eyebrow: string;
  title: string;
  greetingName: string;
  bodyHtml: string;
  footerNote: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f6;font-family:-apple-system,BlinkMacSystemFont,'Inter','Segoe UI',Roboto,sans-serif;color:#111827;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f4f6;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e5e7eb;border-radius:20px;overflow:hidden;box-shadow:0 4px 20px rgba(17,24,39,0.06);">
          <tr>
            <td style="padding:24px 28px 20px 28px;border-bottom:1px solid #f0f1f4;background-color:#fafafa;">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align:middle;padding-right:10px;">
                    <img src="cid:${BRAND_LOGO_CID}" alt="MediTouch" width="32" height="32" style="display:block;width:32px;height:32px;border:0;" />
                  </td>
                  <td style="vertical-align:middle;">
                    <div style="font-size:20px;line-height:1.2;color:#111827;letter-spacing:-0.02em;">
                      <strong style="font-weight:700;">Medi</strong><span style="font-weight:400;">Touch</span>
                    </div>
                  </td>
                </tr>
              </table>
              <div style="margin-top:10px;display:inline-block;padding:3px 10px;border-radius:9999px;background-color:#ede9fe;color:#6d28d9;font-size:11px;font-weight:600;letter-spacing:0.03em;text-transform:uppercase;">
                ${escapeHtml(params.eyebrow)}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 12px 0;font-size:22px;line-height:1.3;font-weight:700;color:#111827;">
                ${escapeHtml(params.title)}
              </h1>
              <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#374151;">
                Hello ${escapeHtml(params.greetingName)},
              </p>
              ${params.bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px;border-top:1px solid #f0f1f4;background-color:#fafafa;">
              <p style="margin:0;font-size:12px;line-height:1.5;color:#6b7280;">
                ${escapeHtml(params.footerNote)}
              </p>
              <p style="margin:8px 0 0 0;font-size:11px;color:#9ca3af;">
                &copy; ${new Date().getFullYear()} MediTouch Healthcare Platform. Automated security notification.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export interface SendCredentialsEmailInput {
  to: string;
  name: string;
  roleLabel: "Doctor" | "Agent" | "Nurse";
  temporaryPassword: string;
}

export async function sendCredentialsEmail(
  input: SendCredentialsEmailInput
): Promise<{ sent: boolean; reason?: string }> {
  const cfg = getSmtpConfig();
  if (!cfg) {
    return {
      sent: false,
      reason:
        "SMTP is not configured in .env; account created without sending email.",
    };
  }

  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.port === 465,
    auth: { user: cfg.user, pass: cfg.pass },
  });

  const subject = `Login Credentials for MediTouch ${input.roleLabel} Account`;
  const html = renderMediTouchEmailLayout({
    eyebrow: `${input.roleLabel} Onboarding`,
    title: "Welcome to MediTouch",
    greetingName: input.name || input.roleLabel,
    bodyHtml: `
      <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#374151;">
        Your MediTouch <strong>${escapeHtml(input.roleLabel)}</strong> account has been provisioned by an administrator. Use the credentials below to sign in:
      </p>
      <div style="background-color:#f9fafb;border:1px solid #e5e7eb;border-radius:14px;padding:16px 18px;margin:16px 0;">
        <p style="margin:4px 0;font-size:13px;color:#374151;">
          <strong style="color:#111827;">Email:</strong> ${escapeHtml(input.to)}
        </p>
        <p style="margin:6px 0 0 0;font-size:13px;color:#374151;">
          <strong style="color:#111827;">Temporary Password:</strong>
          <code style="background:#ede9fe;color:#5b21b6;padding:2px 8px;border-radius:6px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:13px;">${escapeHtml(input.temporaryPassword)}</code>
        </p>
      </div>
    `,
    footerNote:
      "For your security, please sign in and update your password immediately.",
  });

  await transporter.sendMail({
    from: cfg.from,
    to: input.to,
    subject,
    html,
    attachments: getBrandLogoAttachments(),
  });

  return { sent: true };
}

export interface SendPasswordResetEmailInput {
  to: string;
  name: string;
  resetUrl: string;
}

export async function sendPasswordResetEmail(
  input: SendPasswordResetEmailInput
): Promise<{ sent: boolean; reason?: string }> {
  const cfg = getSmtpConfig();
  if (!cfg) {
    return {
      sent: false,
      reason:
        "SMTP is not configured in .env; password reset email skipped.",
    };
  }

  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.port === 465,
    auth: { user: cfg.user, pass: cfg.pass },
  });

  const safeUrl = escapeHtml(input.resetUrl);
  const subject = "Reset Your MediTouch Password";
  const html = renderMediTouchEmailLayout({
    eyebrow: "Account Security",
    title: "Password Reset Request",
    greetingName: input.name || "User",
    bodyHtml: `
      <p style="margin:0 0 18px 0;font-size:14px;line-height:1.6;color:#374151;">
        We received a request to reset the password for your MediTouch account (<strong>${escapeHtml(input.to)}</strong>). Click the button below to choose a new password:
      </p>
      <div style="margin:24px 0;">
        <a href="${safeUrl}" style="display:inline-block;background-color:#7c3aed;color:#ffffff;text-decoration:none;padding:12px 26px;border-radius:9999px;font-size:14px;font-weight:600;">
          Reset Password
        </a>
      </div>
      <div style="background-color:#f9fafb;border:1px solid #e5e7eb;border-radius:12px;padding:12px 14px;margin-top:16px;">
        <p style="margin:0 0 4px 0;font-size:11px;font-weight:600;color:#6b7280;text-transform:uppercase;letter-spacing:0.04em;">
          Or copy &amp; paste this link
        </p>
        <p style="margin:0;font-size:12px;line-height:1.4;color:#4b5563;word-break:break-all;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;">
          ${safeUrl}
        </p>
      </div>
    `,
    footerNote:
      "This password reset link expires in 1 hour. If you did not request this reset, you can safely ignore this email.",
  });

  await transporter.sendMail({
    from: cfg.from,
    to: input.to,
    subject,
    html,
    attachments: getBrandLogoAttachments(),
  });

  return { sent: true };
}

async function sendRenderedEmail(params: {
  to: string;
  subject: string;
  html: string;
  skipReason: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const cfg = getSmtpConfig();
  if (!cfg) {
    return { sent: false, reason: params.skipReason };
  }

  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.port === 465,
    auth: { user: cfg.user, pass: cfg.pass },
  });

  await transporter.sendMail({
    from: cfg.from,
    to: params.to,
    subject: params.subject,
    html: params.html,
    attachments: getBrandLogoAttachments(),
  });

  return { sent: true };
}

export async function sendDoctorApplicationReceivedEmail(input: {
  to: string;
  name: string;
  licenseId: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const html = renderMediTouchEmailLayout({
    eyebrow: "Doctor Verification",
    title: "Application Received",
    greetingName: input.name || "Doctor",
    bodyHtml: `
      <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#374151;">
        Thank you for applying to join <strong>MediTouch</strong>. Our medical credentialing team has received your registration and KYC documents for review.
      </p>
      <div style="background-color:#f9fafb;border:1px solid #e5e7eb;border-radius:14px;padding:16px 18px;margin:16px 0;">
        <p style="margin:4px 0;font-size:13px;color:#374151;">
          <strong style="color:#111827;">Applicant Email:</strong> ${escapeHtml(input.to)}
        </p>
        <p style="margin:6px 0 0 0;font-size:13px;color:#374151;">
          <strong style="color:#111827;">Medical License ID:</strong> ${escapeHtml(input.licenseId)}
        </p>
      </div>
    `,
    footerNote:
      "You will receive your login credentials by email once an administrator approves your application.",
  });

  return sendRenderedEmail({
    to: input.to,
    subject: "MediTouch Doctor Application Received",
    html,
    skipReason: "SMTP is not configured in .env; acknowledgment email skipped.",
  });
}

export async function sendDoctorApplicationDeclinedEmail(input: {
  to: string;
  name: string;
  reason: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const html = renderMediTouchEmailLayout({
    eyebrow: "Doctor Verification",
    title: "Application Update",
    greetingName: input.name || "Doctor",
    bodyHtml: `
      <p style="margin:0 0 16px 0;font-size:14px;line-height:1.6;color:#374151;">
        Thank you for your interest in joining <strong>MediTouch</strong>. After reviewing your submitted credentials, we are unable to approve your application at this time.
      </p>
      <div style="background-color:#fef2f2;border:1px solid #fecaca;border-radius:14px;padding:16px 18px;margin:16px 0;">
        <p style="margin:0 0 4px 0;font-size:12px;font-weight:600;color:#991b1b;text-transform:uppercase;letter-spacing:0.04em;">
          Reviewer Feedback
        </p>
        <p style="margin:0;font-size:13px;line-height:1.5;color:#7f1d1d;">
          ${escapeHtml(input.reason)}
        </p>
      </div>
    `,
    footerNote:
      "You may submit a new application with updated documentation whenever ready.",
  });

  return sendRenderedEmail({
    to: input.to,
    subject: "Update on Your MediTouch Doctor Application",
    html,
    skipReason: "SMTP is not configured in .env; decline notification email skipped.",
  });
}
