import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { config } from './config/env.js';
import apiRoutes from './routes/index.js';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware.js';
import { ApiResponse } from './utils/apiResponse.js';

const app = express();

// Security middleware
app.use(helmet());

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

// Root welcome route
app.get('/', (req, res) => {
  return ApiResponse.success(
    res,
    {
      name: 'Atom Backend API',
      version: '1.0.0',
      database: 'Neon PostgreSQL',
      docs: {
        health: 'GET /api/v1/health',
        signup: 'POST /api/v1/auth/signup',
        login: 'POST /api/v1/auth/login',
        forgotPassword: 'POST /api/v1/auth/forgot-password',
        resetPassword: 'POST /api/v1/auth/reset-password',
        profile: 'GET /api/v1/auth/me',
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
