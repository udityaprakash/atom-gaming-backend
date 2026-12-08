import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { verifyAuth } from '../middlewares/auth.middleware.js';
import {
  signupSchema,
  verifyOtpSchema,
  resendOtpSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  logoutSchema,
  accessInfoQuerySchema,
} from '../validators/auth.validator.js';

const router = Router();

// Public Authentication Endpoints
router.post('/signup', validate(signupSchema), authController.signup);
router.post('/verify-otp', validate(verifyOtpSchema), authController.verifyOtp);
router.post('/resend-otp', validate(resendOtpSchema), authController.resendOtp);
router.post('/login', validate(loginSchema), authController.login);
router.post('/forgot-password', validate(forgotPasswordSchema), authController.forgotPassword);
router.post('/reset-password', validate(resetPasswordSchema), authController.resetPassword);

// Protected Merchant Endpoints
router.get('/me', verifyAuth, authController.getMe);
router.get('/access-info', verifyAuth, validate(accessInfoQuerySchema, 'query'), authController.getAccessInfo);
router.post('/logout', verifyAuth, validate(logoutSchema), authController.logout);
router.delete('/account', verifyAuth, authController.deleteAccount);

export default router;
