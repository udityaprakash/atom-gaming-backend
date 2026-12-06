import dotenv from 'dotenv';

dotenv.config();

const normalizePemKey = (key = '') => key.replace(/\\n/g, '\n').trim();

export const config = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || '',
  jwt: {
    secret: process.env.JWT_SECRET || 'fallback_development_secret_do_not_use_in_prod',
    expiresIn: process.env.JWT_EXPIRES_IN || 'never',
  },
  accessJwt: {
    privateKey: normalizePemKey(process.env.ACCESS_JWT_PRIVATE_KEY),
    publicKey: normalizePemKey(process.env.ACCESS_JWT_PUBLIC_KEY),
    expiresIn: process.env.ACCESS_JWT_EXPIRES_IN || '7d',
  },
  otp: {
    expiryMinutes: parseInt(process.env.OTP_EXPIRY_MINUTES || '10', 10),
  },
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    fromEmail: process.env.FROM_EMAIL || '"Atom Support" <no-reply@atom.local>',
  },
  cors: {
    allowedOrigins: process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : '*',
  },
};
