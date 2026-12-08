import { ApiResponse } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import * as authService from '../services/auth.service.js';
import * as accessService from '../services/access.service.js';

/**
 * @desc   Register a new shop owner / merchant and send email verification OTP
 * @route  POST /api/v1/auth/signup
 * @access Public
 */
export const signup = asyncHandler(async (req, res) => {
  const result = await authService.signupMerchant(req.body);

  return ApiResponse.created(
    res,
    result,
    'Merchant account registered successfully. An OTP has been sent to your email for verification.'
  );
});

/**
 * @desc   Verify signup email OTP, mark account as verified, and issue signed JWT Bearer token
 * @route  POST /api/v1/auth/verify-otp
 * @access Public
 */
export const verifyOtp = asyncHandler(async (req, res) => {
  const result = await authService.verifySignupOtp(req.body);

  return ApiResponse.success(
    res,
    result,
    'Email verified successfully and signed JWT Bearer token issued.'
  );
});

/**
 * @desc   Resend email verification OTP for unverified accounts
 * @route  POST /api/v1/auth/resend-otp
 * @access Public
 */
export const resendOtp = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const result = await authService.resendVerificationOtp(email);

  return ApiResponse.success(
    res,
    result,
    `Verification OTP has been resent successfully to ${email}.`
  );
});

/**
 * @desc   Login merchant with email & password
 * @route  POST /api/v1/auth/login
 * @access Public
 */
export const login = asyncHandler(async (req, res) => {
  const result = await authService.loginMerchant(req.body);

  const message = result.auth
    ? 'Login successful. Authenticated session token issued.'
    : 'Account is not verified. A verification OTP has been sent to your email. Please verify via OTP to receive an authentication token.';

  return ApiResponse.success(res, result, message);
});

/**
 * @desc   Mark user unverified and send OTP to email for password reset with expiry timer
 * @route  POST /api/v1/auth/forgot-password
 * @access Public
 */
export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const result = await authService.requestPasswordOtp(email);

  return ApiResponse.success(
    res,
    result,
    `Password reset OTP has been sent successfully to ${email}. Account verification reset until password change is completed.`
  );
});

/**
 * @desc   Reset password using verified OTP and prompt user to login again
 * @route  POST /api/v1/auth/reset-password
 * @access Public
 */
export const resetPassword = asyncHandler(async (req, res) => {
  const result = await authService.resetPasswordWithOtp(req.body);

  return ApiResponse.success(
    res,
    result,
    'Password has been reset successfully. Please try logging in again with your new password.'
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

/**
 * @desc   Logout from a specific device by removing device_id from device_info
 * @route  POST /api/v1/auth/logout
 * @access Private
 */
export const logout = asyncHandler(async (req, res) => {
  await authService.logoutDevice(req.user.id, req.body.device_id);

  return ApiResponse.success(
    res,
    'Logged out from device successfully.'
  );
});

/**
 * @desc   Get RS256-signed JWT containing user activity, access permissions, and limits
 * @route  GET /api/v1/auth/access-info?time=<epoch_seconds>
 * @access Private
 */
export const getAccessInfo = asyncHandler(async (req, res) => {
  const result = await accessService.getSignedAccessPermissions(req.user.id, req.query.time);

  return ApiResponse.success(
    res,
    result,
    'Access permissions token issued successfully.'
  );
});

/**
 * @desc   Request account deletion: deactivates user (is_active = false) and sends confirmation email
 * @route  DELETE /api/v1/auth/account
 * @access Private
 */
export const deleteAccount = asyncHandler(async (req, res) => {
  const result = await authService.requestAccountDeletion(req.user.id);

  return ApiResponse.success(
    res,
    result,
    'Account deletion request processed. Your account has been deactivated and a confirmation email has been sent.'
  );
});
