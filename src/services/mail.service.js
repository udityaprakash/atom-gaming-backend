import nodemailer from 'nodemailer';
import { config } from '../config/env.js';

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;

  if (config.smtp.host && config.smtp.user && config.smtp.pass) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: {
        user: config.smtp.user,
        pass: config.smtp.pass,
      },
    });
  }
  return transporter;
};

/**
 * Dispatch an email via configured SMTP transporter, or simulate via console in dev/test
 */
const dispatchEmail = async ({ to, subject, html, text, simulationDetails = {} }) => {
  const mailTransporter = getTransporter();

  if (!mailTransporter) {
    console.log('\n======================================================');
    console.log(' [EMAIL SERVICE SIMULATION] (No SMTP configured)');
    console.log(` To: ${to}`);
    console.log(` Subject: ${subject}`);
    Object.entries(simulationDetails).forEach(([key, value]) => {
      console.log(` ${key}: ${value}`);
    });
    console.log('======================================================\n');
    return { simulated: true, to, ...simulationDetails };
  }

  const info = await mailTransporter.sendMail({
    from: config.smtp.fromEmail,
    to,
    subject,
    html,
    text,
  });

  return { simulated: false, messageId: info.messageId };
};

const EMAIL_TEMPLATES = {
  email_verification: {
    subject: 'Verify Your Email - Atom Backend',
    heading: 'Email Verification',
    intro: 'Thank you for signing up! Please use the One-Time Password (OTP) below to verify your email address and activate your session.',
    ignoreNote: 'If you did not create an account, you can safely ignore this email.',
  },
  password_reset: {
    subject: 'Password Reset OTP - Atom Backend',
    heading: 'Password Reset Verification',
    intro: 'You requested to reset your password. Use the One-Time Password (OTP) below to proceed.',
    ignoreNote: 'If you did not request a password reset, please ignore this email.',
  },
};

/**
 * Send an OTP email for either email verification or password reset
 * @param {string} toEmail
 * @param {string} otp
 * @param {number} expiryMinutes
 * @param {'email_verification' | 'password_reset'} purpose
 */
export const sendOtpEmail = async (toEmail, otp, expiryMinutes = 10, purpose = 'email_verification') => {
  const template = EMAIL_TEMPLATES[purpose] || EMAIL_TEMPLATES.email_verification;

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 550px; margin: auto; padding: 25px; border: 1px solid #e2e8f0; border-radius: 8px;">
      <h2 style="color: #1e293b; text-align: center; margin-bottom: 20px;">${template.heading}</h2>
      <p style="color: #475569; font-size: 15px; line-height: 1.5;">
        ${template.intro}
      </p>
      <div style="background-color: #f1f5f9; padding: 18px; text-align: center; border-radius: 6px; margin: 25px 0;">
        <span style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #0284c7;">${otp}</span>
      </div>
      <p style="color: #64748b; font-size: 13px;">
        This OTP is valid for <strong>${expiryMinutes} minutes</strong>. ${template.ignoreNote}
      </p>
    </div>
  `;

  return dispatchEmail({
    to: toEmail,
    subject: template.subject,
    html,
    text: `Your OTP is ${otp}. It will expire in ${expiryMinutes} minutes.`,
    simulationDetails: {
      'OTP Code': otp,
      'Expires in': `${expiryMinutes} minutes`,
    },
  });
};

/**
 * Send account deletion confirmation email
 * @param {string} toEmail
 * @param {string} ownerName
 */
export const sendAccountDeletionEmail = async (toEmail, ownerName = 'User') => {
  const subject = 'Account Deletion Request Received - Atom Backend';
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 550px; margin: auto; padding: 25px; border: 1px solid #e2e8f0; border-radius: 8px;">
      <h2 style="color: #dc2626; text-align: center; margin-bottom: 20px;">Account Deletion Requested</h2>
      <p style="color: #475569; font-size: 15px; line-height: 1.5;">
        Hello ${ownerName},
      </p>
      <p style="color: #475569; font-size: 15px; line-height: 1.5;">
        We have received your request to delete your account. Your account has been deactivated immediately and will no longer be accessible.
      </p>
      <p style="color: #64748b; font-size: 13px; margin-top: 20px;">
        If you did not initiate this request, please contact our support team immediately.
      </p>
    </div>
  `;

  return dispatchEmail({
    to: toEmail,
    subject,
    html,
    text: `Hello ${ownerName}, your account deletion request has been received and your account has been deactivated.`,
    simulationDetails: {
      Action: 'Account Deactivated (is_active = false)',
    },
  });
};

export const sendVerificationEmail = (toEmail, otp, expiryMinutes = 10) =>
  sendOtpEmail(toEmail, otp, expiryMinutes, 'email_verification');

export const sendPasswordResetEmail = (toEmail, otp, expiryMinutes = 10) =>
  sendOtpEmail(toEmail, otp, expiryMinutes, 'password_reset');
