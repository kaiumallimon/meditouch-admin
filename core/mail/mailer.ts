import nodemailer from "nodemailer";

export interface SendCredentialsEmailInput {
  to: string;
  name: string;
  roleLabel: "Doctor" | "Agent";
  temporaryPassword: string;
}

export async function sendCredentialsEmail(
  input: SendCredentialsEmailInput
): Promise<{ sent: boolean; reason?: string }> {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || "587");
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || user;

  if (!host || !user || !pass || !from) {
    return {
      sent: false,
      reason: "SMTP is not configured in .env; account created without sending email.",
    };
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  const subject = `Login Credentials for MediTouch ${input.roleLabel} Account`;
  const html = `
    <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
      <h2 style="color: #5C05AE; margin-bottom: 8px;">Welcome to MediTouch</h2>
      <p>Hello ${input.name},</p>
      <p>Your MediTouch <strong>${input.roleLabel}</strong> account has been created by the administrator.</p>
      <div style="background: #f9fafb; padding: 16px; border-radius: 8px; margin: 16px 0;">
        <p style="margin: 4px 0;"><strong>Email:</strong> ${input.to}</p>
        <p style="margin: 4px 0;"><strong>Temporary Password:</strong> ${input.temporaryPassword}</p>
      </div>
      <p style="color: #6b7280; font-size: 13px;">Please sign in and change your password as soon as possible.</p>
    </div>
  `;

  await transporter.sendMail({
    from,
    to: input.to,
    subject,
    html,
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
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || "587");
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || user;

  if (!host || !user || !pass || !from) {
    return {
      sent: false,
      reason: "SMTP is not configured in .env; password reset email skipped.",
    };
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  const subject = "Reset Your MediTouch Password";
  const html = `
    <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
      <h2 style="color: #5C05AE; margin-bottom: 8px;">Password Reset Request</h2>
      <p>Hello ${input.name || "User"},</p>
      <p>We received a request to reset the password for your MediTouch account.</p>
      <div style="margin: 24px 0;">
        <a href="${input.resetUrl}" style="display: inline-block; background: #5C05AE; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 9999px; font-weight: 600;">
          Reset Password
        </a>
      </div>
      <p style="color: #6b7280; font-size: 13px;">This link expires in 1 hour. If you did not request a password reset, you can safely ignore this email.</p>
    </div>
  `;

  await transporter.sendMail({
    from,
    to: input.to,
    subject,
    html,
  });

  return { sent: true };
}
