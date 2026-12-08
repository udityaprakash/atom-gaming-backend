import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { config } from './config/env.js';
import apiRoutes from './routes/index.js';
import swaggerRouter from './docs/swagger.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';
import { ApiResponse } from './utils/apiResponse.js';

const app = express();

// Security middleware - CSP disabled to permit Swagger UI CDN scripts & stylesheets
app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);

// CORS configuration
app.use(
  cors({
    origin: config.cors.allowedOrigins === '*' ? '*' : config.cors.allowedOrigins,
    credentials: true,
  })
);

// Body parsers
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Swagger Interactive API Documentation
app.use('/api/docs', swaggerRouter);
app.use('/docs', swaggerRouter);

// Root welcome route
app.get('/', (req, res) => {
  return ApiResponse.success(
    res,
    {
      name: 'Atom Backend API',
      version: '1.0.0',
      database: 'Neon PostgreSQL',
      documentation: {
        swaggerUi: '/api/docs',
        openApiJson: '/api/docs/spec.json',
      },
      endpoints: {
        health: 'GET /api/v1/health',
        signup: 'POST /api/v1/auth/signup',
        verifyOtp: 'POST /api/v1/auth/verify-otp',
        resendOtp: 'POST /api/v1/auth/resend-otp',
        login: 'POST /api/v1/auth/login',
        logout: 'POST /api/v1/auth/logout',
        forgotPassword: 'POST /api/v1/auth/forgot-password',
        resetPassword: 'POST /api/v1/auth/reset-password',
        profile: 'GET /api/v1/auth/me',
        accessInfo: 'GET /api/v1/auth/access-info?time=<epoch_seconds>',
        deleteAccount: 'DELETE /api/v1/auth/account',
      },
    },
    'Welcome to the Atom Backend REST API'
  );
});

// Mount versioned API routes
app.use('/api/v1', apiRoutes);

// Catch-all 404 for undefined routes
app.use(notFoundHandler);

// Global centralized error handler
app.use(errorHandler);

export default app;
