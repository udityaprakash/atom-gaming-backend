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
 * Send Password Reset OTP email
 * @param {string} toEmail 
 * @param {string} otp 
 * @param {number} expiryMinutes 
 */
export const sendPasswordResetEmail = async (toEmail, otp, expiryMinutes = 10) => {
  const mailTransporter = getTransporter();

  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-width: 550px; margin: auto; padding: 25px; border: 1px solid #e2e8f0; border-radius: 8px;">
      <h2 style="color: #1e293b; text-align: center; margin-bottom: 20px;">Password Reset Verification</h2>
      <p style="color: #475569; font-size: 15px; line-height: 1.5;">
        You requested to reset your password. Use the One-Time Password (OTP) below to proceed.
      </p>
      <div style="background-color: #f1f5f9; padding: 18px; text-align: center; border-radius: 6px; margin: 25px 0;">
        <span style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #0284c7;">${otp}</span>
      </div>
      <p style="color: #64748b; font-size: 13px;">
        This OTP is valid for <strong>${expiryMinutes} minutes</strong>. If you did not request a password reset, please ignore this email.
      </p>
    </div>
  `;

  if (!mailTransporter) {
    console.log('\n======================================================');
    console.log(' [EMAIL SERVICE SIMULATION] (No SMTP configured)');
    console.log(` To: ${toEmail}`);
    console.log(` Subject: Password Reset OTP`);
    console.log(` OTP Code: ${otp}`);
    console.log(` Expires in: ${expiryMinutes} minutes`);
    console.log('======================================================\n');
    return { simulated: true, to: toEmail, otp };
  }

  const mailOptions = {
    from: config.smtp.fromEmail,
    to: toEmail,
    subject: 'Password Reset OTP - Atom Backend',
    html: htmlContent,
    text: `Your password reset OTP is ${otp}. It will expire in ${expiryMinutes} minutes.`,
  };

  const info = await mailTransporter.sendMail(mailOptions);
  return { simulated: false, messageId: info.messageId };
};
