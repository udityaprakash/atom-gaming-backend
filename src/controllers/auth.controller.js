import { ApiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as authService from '../services/auth.service.js';

/**
 * @desc   Register a new shop owner / merchant
 * @route  POST /api/v1/auth/signup
 * @access Public
 */
export const signup = asyncHandler(async (req, res) => {
  const result = await authService.signupMerchant(req.body);

  return ApiResponse.created(
    res,
    result,
    'Merchant account created successfully and signed JWT token issued.'
  );
});

/**
 * @desc   Login merchant with email & password
 * @route  POST /api/v1/auth/login
 * @access Public
 */
export const login = asyncHandler(async (req, res) => {
  const result = await authService.loginMerchant(req.body);

  return ApiResponse.success(
    res,
    result,
    'Login successful. Authenticated session token issued.'
  );
});

/**
 * @desc   Send OTP to email for password reset
 * @route  POST /api/v1/auth/forgot-password
 * @access Public
 */
export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const result = await authService.requestPasswordOtp(email);

  return ApiResponse.success(
    res,
    result,
    `Password reset OTP has been sent successfully to ${email}.`
  );
});

/**
 * @desc   Reset password using verified OTP
 * @route  POST /api/v1/auth/reset-password
 * @access Public
 */
export const resetPassword = asyncHandler(async (req, res) => {
  const result = await authService.resetPasswordWithOtp(req.body);

  return ApiResponse.success(
    res,
    result,
    'Password has been reset successfully. You can now login with your new password.'
  );
});

/**
 * @desc   Get current authenticated merchant profile
 * @route  GET /api/v1/auth/me
 * @access Private
 */
export const getMe = asyncHandler(async (req, res) => {
  const user = await authService.getUserById(req.user.id);

  return ApiResponse.success(
    res,
    { user },
    'Current merchant profile retrieved successfully.'
  );
});
