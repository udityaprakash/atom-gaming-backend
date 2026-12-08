import { z } from 'zod';

const emailField = z
  .string({ required_error: 'Email is required' })
  .trim()
  .email('Invalid email address format')
  .toLowerCase();

const otpField = z
  .string({ required_error: 'OTP is required' })
  .trim()
  .length(6, 'OTP must be exactly 6 digits');

const deviceIdField = z
  .string({ required_error: 'device_id is required' })
  .trim()
  .uuid('device_id must be a valid UUID');

export const addressSchema = z.object({
  verbalAddress: z
    .string({ required_error: 'Verbal address is required' })
    .min(3, 'Address must be at least 3 characters long'),
  latitude: z
    .number({ required_error: 'Latitude is required' })
    .min(-90, 'Latitude must be >= -90')
    .max(90, 'Latitude must be <= 90'),
  longitude: z
    .number({ required_error: 'Longitude is required' })
    .min(-180, 'Longitude must be >= -180')
    .max(180, 'Longitude must be <= 180'),
});

export const signupSchema = z.object({
  ownerName: z
    .string({ required_error: 'Owner name is required' })
    .trim()
    .min(2, 'Owner name must be at least 2 characters')
    .max(150, 'Owner name must be under 150 characters'),
  shopName: z
    .string({ required_error: 'Shop name is required' })
    .trim()
    .min(2, 'Shop name must be at least 2 characters')
    .max(150, 'Shop name must be under 150 characters'),
  email: emailField,
  phoneNumber: z
    .string({ required_error: 'Phone number is required' })
    .trim()
    .regex(/^[+]?[0-9\s-]{7,20}$/, 'Invalid phone number format'),
  address: addressSchema,
  password: z
    .string({ required_error: 'Password is required' })
    .min(6, 'Password must be at least 6 characters long')
    .max(100, 'Password must be under 100 characters'),
  device_id: deviceIdField,
});

export const verifyOtpSchema = z.object({
  email: emailField,
  otp: otpField,
});

export const resendOtpSchema = z.object({
  email: emailField,
});

export const loginSchema = z.object({
  email: emailField,
  password: z
    .string({ required_error: 'Password is required' })
    .min(1, 'Password cannot be empty'),
  device_id: deviceIdField,
});

export const forgotPasswordSchema = z.object({
  email: emailField,
});

export const resetPasswordSchema = z.object({
  email: emailField,
  otp: otpField,
  newPassword: z
    .string({ required_error: 'New password is required' })
    .min(6, 'New password must be at least 6 characters long')
    .max(100, 'New password must be under 100 characters'),
});

export const logoutSchema = z.object({
  device_id: deviceIdField,
});

export const accessInfoQuerySchema = z.object({
  time: z
    .string({ required_error: 'time query parameter is required' })
    .trim()
    .regex(/^\d{1,12}$/, 'time must be a valid epoch timestamp in seconds')
    .transform((val) => Number(val))
    .refine((ts) => Number.isSafeInteger(ts) && ts > 0, {
      message: 'time must be a valid positive epoch timestamp in seconds',
    }),
});
