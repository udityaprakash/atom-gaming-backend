import swaggerUi from 'swagger-ui-express';
import { Router } from 'express';

export const swaggerSpec = {
  openapi: '3.0.0',
  info: {
    title: 'Atom Backend API Specification',
    version: '1.0.0',
    description: `
### Overview
A scalable Express.js authentication microservice connected to **Neon Serverless PostgreSQL** and deployed on **Vercel Functions**.

### Key Architectural Mechanisms
1. **Neon Serverless PostgreSQL**: 
   - Utilizes PgBouncer connection pooling with SSL encryption (\`sslmode=require\`).
   - Tables include \`users\` (with \`verified\` status flag) and \`otp_verifications\` (purpose-scoped OTP tracking).
2. **Email OTP Verification Flow (Signup)**:
   - \`POST /api/v1/auth/signup\` registers the merchant with \`verified: false\` and emails a 6-digit OTP (no JWT token is issued yet).
   - \`POST /api/v1/auth/verify-otp\` verifies the OTP, sets \`verified: true\`, and issues the signed **JWT Bearer token**.
   - \`POST /api/v1/auth/resend-otp\` dispatches a fresh verification OTP if needed.
3. **Dynamic JWT Token Expiration**:
   - By default, tokens do not expire when \`JWT_EXPIRES_IN=never\` (no \`exp\` claim is injected).
   - Setting \`JWT_EXPIRES_IN=1d\`, \`7d\`, or \`30d\` in \`.env\` immediately and dynamically enforces token expiration without code changes.
4. **Forgot & Reset Password OTP Flow**:
   - \`POST /api/v1/auth/forgot-password\` marks \`verified = false\`, emails a 6-digit OTP, and returns the OTP expiration timer (\`expiresInMinutes\`, \`expiresInSeconds\`, \`expiresAt\`).
   - \`POST /api/v1/auth/reset-password\` verifies the OTP, updates the hashed password, restores \`verified = true\`, invalidates the OTP, and instructs the user to log in again.
5. **Standard Envelope Pattern**:
   - All responses follow the unified \`ApiResponse\` format: \`{ success, statusCode, message, data, errors? }\`.
`,
    contact: {
      name: 'Atom API Support',
      email: 'support@atom.local',
    },
  },
  servers: [
    {
      url: '/',
      description: 'Current Environment (Vercel Serverless / Localhost)',
    },
    {
      url: 'http://localhost:5000',
      description: 'Local Development Server',
    },
  ],
  tags: [
    {
      name: 'Authentication',
      description: 'Merchant signup, OTP email verification, login, password recovery via OTP, and authenticated profile',
    },
    {
      name: 'System',
      description: 'Application health, telemetry, and uptime checks',
    },
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Provide your signed JWT token in the format: `Bearer <token>`',
      },
    },
    schemas: {
      Address: {
        type: 'object',
        required: ['verbalAddress', 'latitude', 'longitude'],
        properties: {
          verbalAddress: {
            type: 'string',
            example: 'Suite 400, 120 Market Street, San Francisco, CA',
            description: 'Human-readable street address',
          },
          latitude: {
            type: 'number',
            format: 'double',
            minimum: -90,
            maximum: 90,
            example: 37.7937,
            description: 'Geographic latitude coordinate (-90 to +90)',
          },
          longitude: {
            type: 'number',
            format: 'double',
            minimum: -180,
            maximum: 180,
            example: -122.3965,
            description: 'Geographic longitude coordinate (-180 to +180)',
          },
        },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer', example: 1 },
          ownerName: { type: 'string', example: 'Alice Walker' },
          shopName: { type: 'string', example: 'Walker Organic Groceries' },
          email: { type: 'string', format: 'email', example: 'alice@walkergroceries.com' },
          phoneNumber: { type: 'string', example: '+1-555-0199' },
          address: { $ref: '#/components/schemas/Address' },
          verified: { type: 'boolean', example: true, description: 'Whether the user has verified their email via OTP' },
          isActive: { type: 'boolean', example: true },
          createdAt: { type: 'string', format: 'date-time', example: '2026-12-01T06:18:00.000Z' },
          updatedAt: { type: 'string', format: 'date-time', example: '2026-12-01T06:18:00.000Z' },
        },
      },
      OtpTimer: {
        type: 'object',
        properties: {
          expiresInMinutes: { type: 'integer', example: 10 },
          expiresInSeconds: { type: 'integer', example: 600 },
          expiresAt: { type: 'string', format: 'date-time', example: '2026-12-01T06:28:00.000Z' },
        },
      },
      AuthSession: {
        type: 'object',
        properties: {
          token: {
            type: 'string',
            example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6MSwiZW1haWwiOiJhbGljZUB3YWxrZXJncm9jZXJpZXMuY29tIn0...',
            description: 'Signed JWT Token',
          },
          expiresIn: {
            type: 'string',
            example: 'never',
            description: 'Duration string or "never" when non-expiring',
          },
          tokenType: {
            type: 'string',
            example: 'Bearer',
          },
        },
      },
      SignupRequest: {
        type: 'object',
        required: ['ownerName', 'shopName', 'email', 'phoneNumber', 'address', 'password', 'device_id'],
        properties: {
          ownerName: {
            type: 'string',
            minLength: 2,
            maxLength: 150,
            example: 'Alice Walker',
            description: 'Full name of the shop owner',
          },
          shopName: {
            type: 'string',
            minLength: 2,
            maxLength: 150,
            example: 'Walker Organic Groceries',
            description: 'Registered business/store name',
          },
          email: {
            type: 'string',
            format: 'email',
            example: 'alice@walkergroceries.com',
            description: 'Unique contact email address',
          },
          phoneNumber: {
            type: 'string',
            example: '+1-555-0199',
            description: 'Contact phone number (with country code)',
          },
          address: {
            $ref: '#/components/schemas/Address',
          },
          password: {
            type: 'string',
            format: 'password',
            minLength: 6,
            maxLength: 100,
            example: 'SecurePassword123',
            description: 'Plaintext password (hashed with bcrypt 12 salt rounds before storage)',
          },
          device_id: {
            type: 'string',
            format: 'uuid',
            example: '550e8400-e29b-41d4-a716-446655440000',
            description: 'Client device UUID recorded in device_info with login timestamp',
          },
        },
      },
      VerifyOtpRequest: {
        type: 'object',
        required: ['email', 'otp'],
        properties: {
          email: {
            type: 'string',
            format: 'email',
            example: 'alice@walkergroceries.com',
          },
          otp: {
            type: 'string',
            minLength: 6,
            maxLength: 6,
            example: '492817',
            description: '6-digit numerical OTP received via email upon signup',
          },
        },
      },
      ResendOtpRequest: {
        type: 'object',
        required: ['email'],
        properties: {
          email: {
            type: 'string',
            format: 'email',
            example: 'alice@walkergroceries.com',
          },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password', 'device_id'],
        properties: {
          email: {
            type: 'string',
            format: 'email',
            example: 'alice@walkergroceries.com',
          },
          password: {
            type: 'string',
            format: 'password',
            example: 'SecurePassword123',
          },
          device_id: {
            type: 'string',
            format: 'uuid',
            example: '550e8400-e29b-41d4-a716-446655440000',
            description: 'Client device UUID recorded in device_info with login timestamp',
          },
        },
      },
      LogoutRequest: {
        type: 'object',
        required: ['device_id'],
        properties: {
          device_id: {
            type: 'string',
            format: 'uuid',
            example: '550e8400-e29b-41d4-a716-446655440000',
            description: 'Device UUID to remove from active device_info entries',
          },
        },
      },
      ForgotPasswordRequest: {
        type: 'object',
        required: ['email'],
        properties: {
          email: {
            type: 'string',
            format: 'email',
            example: 'alice@walkergroceries.com',
            description: 'Registered merchant email to receive 6-digit password reset OTP',
          },
        },
      },
      ResetPasswordRequest: {
        type: 'object',
        required: ['email', 'otp', 'newPassword'],
        properties: {
          email: {
            type: 'string',
            format: 'email',
            example: 'alice@walkergroceries.com',
          },
          otp: {
            type: 'string',
            minLength: 6,
            maxLength: 6,
            example: '492817',
            description: '6-digit numerical OTP received via email',
          },
          newPassword: {
            type: 'string',
            format: 'password',
            minLength: 6,
            maxLength: 100,
            example: 'NewStrongPassword456',
            description: 'Updated account password',
          },
        },
      },
      StandardSuccessResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          statusCode: { type: 'integer', example: 200 },
          message: { type: 'string', example: 'Operation completed successfully.' },
        },
      },
      StandardErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          statusCode: { type: 'integer', example: 400 },
          message: { type: 'string', example: 'Validation failed' },
          errors: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                field: { type: 'string', example: 'email' },
                message: { type: 'string', example: 'Invalid email address' },
              },
            },
          },
        },
      },
    },
  },
  paths: {
    '/api/v1/auth/signup': {
      post: {
        tags: ['Authentication'],
        summary: 'Register a new merchant & send email verification OTP',
        description: `
Registers a new shop owner in Neon PostgreSQL with \`verified: false\`, securely hashes the password with bcrypt (12 rounds), and emails a 6-digit verification OTP.
A signed JWT token is **not** issued here; call \`POST /api/v1/auth/verify-otp\` with the OTP to verify the account and obtain the Bearer token.
        `,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/SignupRequest' },
            },
          },
        },
        responses: {
          201: {
            description: 'Account created and verification OTP sent to email',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/StandardSuccessResponse' },
                    {
                      properties: {
                        statusCode: { example: 201 },
                        data: {
                          type: 'object',
                          properties: {
                            user: { $ref: '#/components/schemas/User' },
                            otpTimer: { $ref: '#/components/schemas/OtpTimer' },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
          400: {
            description: 'Validation failed on input payload (e.g. coordinates out of range, short password)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StandardErrorResponse' },
              },
            },
          },
          409: {
            description: 'Conflict - an account with this email already exists',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StandardErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/api/v1/auth/verify-otp': {
      post: {
        tags: ['Authentication'],
        summary: 'Verify signup OTP and issue Bearer JWT token',
        description: `
Validates the 6-digit email verification OTP sent during signup. Upon success, marks the user's \`verified\` column as \`true\` in Neon DB, invalidates the OTP, and returns the signed **Bearer JWT token**.
        `,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/VerifyOtpRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Email verified successfully and signed JWT Bearer token issued',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/StandardSuccessResponse' },
                    {
                      properties: {
                        data: {
                          type: 'object',
                          properties: {
                            user: { $ref: '#/components/schemas/User' },
                            auth: { $ref: '#/components/schemas/AuthSession' },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
          400: {
            description: 'Invalid/expired OTP or email already verified',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StandardErrorResponse' },
              },
            },
          },
          404: {
            description: 'No account found associated with this email',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StandardErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/api/v1/auth/resend-otp': {
      post: {
        tags: ['Authentication'],
        summary: 'Resend email verification OTP',
        description: 'Generates and emails a fresh 6-digit verification OTP for an unverified merchant account.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ResendOtpRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Verification OTP resent with expiration timer',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/StandardSuccessResponse' },
                    {
                      properties: {
                        data: {
                          type: 'object',
                          properties: {
                            email: { type: 'string', example: 'alice@walkergroceries.com' },
                            expiresInMinutes: { type: 'integer', example: 10 },
                            expiresInSeconds: { type: 'integer', example: 600 },
                            expiresAt: { type: 'string', format: 'date-time' },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
          400: {
            description: 'Account is already verified',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StandardErrorResponse' },
              },
            },
          },
          404: {
            description: 'Account not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StandardErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/api/v1/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Merchant authentication',
        description: 'Validates merchant credentials against Neon DB. If `verified` is `true`, returns `user` along with a signed `auth` JWT token. If `verified` is `false`, sends a verification OTP to the email and returns `user` + `otpTimer` with no `auth` data so you can verify via `/api/v1/auth/verify-otp`.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/LoginRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Credentials valid. Returns `user` + `auth` when verified, or `user` + `otpTimer` (with OTP emailed) when unverified.',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/StandardSuccessResponse' },
                    {
                      properties: {
                        data: {
                          type: 'object',
                          properties: {
                            user: { $ref: '#/components/schemas/User' },
                            auth: { $ref: '#/components/schemas/AuthSession' },
                            otpTimer: { $ref: '#/components/schemas/OtpTimer' },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
          401: {
            description: 'Unauthorized - invalid email or password',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StandardErrorResponse' },
              },
            },
          },
          403: {
            description: 'Forbidden - account deactivated or allowed device limit reached ("Please logout from your previous device to login into this device.")',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StandardErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/api/v1/auth/logout': {
      post: {
        tags: ['Authentication'],
        summary: 'Logout from a specific device',
        description: 'Requires a valid JWT Bearer token and removes the specified `device_id` entry from the user\'s `device_info` array so another device can log in.',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/LogoutRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Device removed from device_info successfully',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/StandardSuccessResponse' },
                    {
                      properties: {
                        data: {
                          type: 'object',
                          properties: {},
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
          401: {
            description: 'Unauthorized - invalid, missing, or expired JWT token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StandardErrorResponse' },
              },
            },
          },
          404: {
            description: 'Device or session not found in device_info',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StandardErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/api/v1/auth/forgot-password': {
      post: {
        tags: ['Authentication'],
        summary: 'Request password reset OTP & mark account unverified',
        description: `
Marks the user's \`verified\` status as \`false\` in Neon DB, generates a cryptographically strong 6-digit numeric OTP, stores its bcrypt hash with an expiration timestamp (\`OTP_EXPIRY_MINUTES\`), emails the OTP, and returns the OTP expiration timer (\`expiresInMinutes\`, \`expiresInSeconds\`, \`expiresAt\`).
        `,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ForgotPasswordRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'OTP sent, account marked unverified, and expiration timer returned',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/StandardSuccessResponse' },
                    {
                      properties: {
                        data: {
                          type: 'object',
                          properties: {
                            email: { type: 'string', example: 'alice@walkergroceries.com' },
                            verified: { type: 'boolean', example: false },
                            expiresInMinutes: { type: 'integer', example: 10 },
                            expiresInSeconds: { type: 'integer', example: 600 },
                            expiresAt: { type: 'string', format: 'date-time', example: '2026-12-01T06:28:00.000Z' },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
          404: {
            description: 'No account registered with the specified email',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StandardErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/api/v1/auth/reset-password': {
      post: {
        tags: ['Authentication'],
        summary: 'Reset password using verified OTP',
        description: `
Validates the submitted 6-digit OTP against active, unexpired records for the email. Upon verification, updates the password hash, restores \`verified = true\`, invalidates the OTP, and returns a success message prompting the user to try logging in again.
        `,
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ResetPasswordRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Password reset successfully. User prompted to try logging in again.',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/StandardSuccessResponse' },
                    {
                      properties: {
                        message: {
                          example: 'Password has been reset successfully. Please try logging in again with your new password.',
                        },
                        data: {
                          type: 'object',
                          properties: {
                            email: { type: 'string', example: 'alice@walkergroceries.com' },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
          400: {
            description: 'Invalid or expired OTP',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StandardErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/api/v1/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Get current authenticated merchant profile',
        description: 'Requires a valid JWT token in the `Authorization: Bearer <token>` header.',
        security: [{ BearerAuth: [] }],
        responses: {
          200: {
            description: 'Merchant profile retrieved successfully',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/StandardSuccessResponse' },
                    {
                      properties: {
                        data: {
                          type: 'object',
                          properties: {
                            user: { $ref: '#/components/schemas/User' },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
          401: {
            description: 'Unauthorized - invalid, missing, or expired JWT token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StandardErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/api/v1/auth/account': {
      delete: {
        tags: ['Authentication'],
        summary: 'Request account deletion',
        description: 'Requires a valid JWT Bearer token in `Authorization: Bearer <token>`. Marks `is_active = false` in the `users` table and sends a confirmation email to the user.',
        security: [{ BearerAuth: [] }],
        responses: {
          200: {
            description: 'Account deactivated and deletion confirmation email sent',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/StandardSuccessResponse' },
                    {
                      properties: {
                        data: {
                          type: 'object',
                          properties: {
                            email: { type: 'string', example: 'alice@walkergroceries.com' },
                            isActive: { type: 'boolean', example: false },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
          400: {
            description: 'Account is already deactivated',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StandardErrorResponse' },
              },
            },
          },
          401: {
            description: 'Unauthorized - invalid, missing, or expired JWT token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StandardErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/api/v1/auth/access-info': {
      get: {
        tags: ['Authentication'],
        summary: 'Get RS256-signed access permissions, limits & activity JWT token',
        description: 'Requires a valid session JWT in `Authorization: Bearer <token>` and a `time` query parameter (epoch seconds, not older than 10 minutes). Checks `users.is_active` and `users.validity`: if `is_active` is `false`, returns `activity: false` with default limits and all features `false`; if `is_active` is `true` and `validity` has expired, returns `activity: true` with default limits and all features `false`; if `is_active` is `true` and `validity` is in the future, returns `activity: true` with `limits` and `features` from `access_info`.',
        security: [{ BearerAuth: [] }],
        parameters: [
          {
            name: 'time',
            in: 'query',
            required: true,
            schema: {
              type: 'integer',
              example: 1796563500,
            },
            description: 'Current client epoch timestamp in seconds (must not be older than 10 minutes)',
          },
        ],
        responses: {
          200: {
            description: 'RS256-signed access permissions token issued successfully',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/StandardSuccessResponse' },
                    {
                      properties: {
                        data: {
                          type: 'object',
                          properties: {
                            token: { type: 'string', description: 'RS256 JWT containing sub, email, iat, exp, activity, limits, features' },
                            algorithm: { type: 'string', example: 'RS256' },
                            expiresIn: { type: 'string', example: '7d' },
                            tokenType: { type: 'string', example: 'Bearer' },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
          400: {
            description: 'Invalid or expired time query parameter (> 10 minutes old)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StandardErrorResponse' },
              },
            },
          },
          401: {
            description: 'Unauthorized - invalid, missing, or expired JWT token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/StandardErrorResponse' },
              },
            },
          },
        },
      },
    },
    '/api/v1/health': {
      get: {
        tags: ['System'],
        summary: 'Service health & uptime status',
        description: 'Returns real-time service uptime, timestamp, and system status.',
        responses: {
          200: {
            description: 'Service operational',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/StandardSuccessResponse' },
                    {
                      properties: {
                        data: {
                          type: 'object',
                          properties: {
                            status: { type: 'string', example: 'healthy' },
                            timestamp: { type: 'string', format: 'date-time' },
                            uptime: { type: 'number', example: 120.45 },
                            service: { type: 'string', example: 'atom-backend' },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
        },
      },
    },
  },
};

const router = Router();

// Endpoint to view the raw OpenAPI JSON specification
router.get('/spec.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  return res.json(swaggerSpec);
});

// Swagger UI configuration with CDN assets so it works seamlessly on Vercel Serverless
const swaggerUiOptions = {
  customCssUrl: 'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0/swagger-ui.min.css',
  customJs: [
    'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0/swagger-ui-bundle.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/5.11.0/swagger-ui-standalone-preset.min.js',
  ],
  customSiteTitle: 'Atom Backend API Docs',
  customCss: `
    .swagger-ui .topbar { display: none }
    .swagger-ui .info { margin: 25px 0 }
    .swagger-ui .info .title { font-size: 28px; color: #0284c7; }
  `,
};

// Mount Swagger UI
router.use('/', swaggerUi.serve);
router.get('/', swaggerUi.setup(swaggerSpec, swaggerUiOptions));

export default router;
