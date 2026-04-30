import nodemailer from 'nodemailer';
import crypto from 'crypto';
import { env } from '../config/env.js';

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  const { smtp } = env;
  const hasSmtp = smtp?.host && smtp?.user && smtp?.pass;
  if (hasSmtp) {
    transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: {
        user: smtp.user,
        pass: smtp.pass,
      },
    });
  }
  return transporter;
}

/**
 * Generate a secure random token for email verification
 */
export function generateVerificationToken() {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Send email verification link to user
 * @param {string} to - Email address
 * @param {string} token - Verification token
 * @param {string} [userName] - Optional user name for personalization
 */
export async function sendVerificationEmail(to, token, userName = '') {
  const transport = getTransporter();
  const verifyUrl = `${env.frontendUrl}/verify-email?token=${token}`;
  const subject = 'Verify your email – Developer Guilds';
  const text = `Hi${userName ? ` ${userName}` : ''},\n\nPlease verify your email by clicking the link below:\n\n${verifyUrl}\n\nThis link expires in 24 hours. If you did not create an account, you can ignore this email.`;
  const html = `
    <p>Hi${userName ? ` ${userName}` : ''},</p>
    <p>Please verify your email by clicking the link below:</p>
    <p><a href="${verifyUrl}" style="color:#2563eb;text-decoration:underline;">Verify my email</a></p>
    <p>Or copy this link: ${verifyUrl}</p>
    <p>This link expires in 24 hours. If you did not create an account, you can ignore this email.</p>
  `;

  if (!transport) {
    console.log('[Email] SMTP not configured. Verification link for', to, ':', verifyUrl);
    return;
  }

  await transport.sendMail({
    from: env.smtp.from,
    to,
    subject,
    text,
    html,
  });
}

/**
 * Send inquiry notification to superadmin(s)
 * @param {Object} inquiry - { name, email, subject, message, inquiryType }
 * @param {string[]} superadminEmails - Array of superadmin email addresses
 */
export async function sendInquiryNotificationEmail(inquiry, superadminEmails = []) {
  if (!superadminEmails?.length) {
    console.log('[Email] No superadmin emails to send inquiry notification');
    return;
  }

  const transport = getTransporter();
  const subject = `[Developer Guilds] New inquiry: ${inquiry.subject}`;
  const text = `
New inquiry from the website:

Name: ${inquiry.name}
Email: ${inquiry.email}
Subject: ${inquiry.subject}
${inquiry.inquiryType ? `Type: ${inquiry.inquiryType}\n` : ''}

Message:
${inquiry.message}
  `;
  const html = `
    <p><strong>New inquiry from the website</strong></p>
    <p><strong>Name:</strong> ${inquiry.name}</p>
    <p><strong>Email:</strong> ${inquiry.email}</p>
    <p><strong>Subject:</strong> ${inquiry.subject}</p>
    ${inquiry.inquiryType ? `<p><strong>Type:</strong> ${inquiry.inquiryType}</p>` : ''}
    <p><strong>Message:</strong></p>
    <p>${inquiry.message.replace(/\n/g, '<br>')}</p>
  `;

  if (!transport) {
    console.log('[Email] SMTP not configured. Inquiry notification:', inquiry);
    return;
  }

  await transport.sendMail({
    from: env.smtp.from,
    to: superadminEmails.join(', '),
    subject,
    text,
    html,
  });
}
