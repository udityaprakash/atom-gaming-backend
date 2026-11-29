import { Router } from 'express';
import authRoutes from './auth.routes.js';
import { ApiResponse } from '../utils/apiResponse.js';

const router = Router();

// Health check endpoint
router.get('/health', (req, res) => {
  return ApiResponse.success(
    res,
    {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      service: 'atom-backend',
    },
    'Service is operating normally.'
  );
});

// Mount authentication routes under /api/v1/auth
router.use('/auth', authRoutes);

export default router;
