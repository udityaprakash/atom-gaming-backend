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
   - Tables include \`users\` (merchant shop owners) and \`password_resets\` (OTP verification tracking).
2. **Dynamic JWT Token Expiration**:
   - By default, tokens do not expire when \`JWT_EXPIRES_IN=never\` (no \`exp\` claim is injected).
   - Setting \`JWT_EXPIRES_IN=1d\`, \`7d\`, or \`30d\` in \`.env\` immediately and dynamically enforces token expiration without code changes.
3. **OTP Password Recovery Mechanism**:
   - Cryptographically random 6-digit numeric OTP.
   - OTP hash is securely stored with an expiration timestamp (\`OTP_EXPIRY_MINUTES\`).
   - Verified OTPs are immediately invalidated (\`used = TRUE\`) to prevent replay attacks.
4. **Standard Envelope Pattern**:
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
      description: 'Merchant signup, login, password recovery via OTP, and authenticated profile',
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
          isActive: { type: 'boolean', example: true },
          createdAt: { type: 'string', format: 'date-time', example: '2026-11-29T13:20:00.000Z' },
          updatedAt: { type: 'string', format: 'date-time', example: '2026-11-29T13:20:00.000Z' },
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
        required: ['ownerName', 'shopName', 'email', 'phoneNumber', 'address', 'password'],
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
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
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
            description: 'Registered merchant email to receive 6-digit OTP',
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
        summary: 'Register a new merchant & store',
        description: `
Registers a new shop owner in the Neon PostgreSQL database, verifies uniqueness of email, securely hashes the password with bcrypt (12 rounds), and issues a signed JWT token immediately upon success.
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
            description: 'Account created successfully and signed JWT token issued',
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
    '/api/v1/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Merchant authentication',
        description: 'Validates merchant credentials against Neon DB and returns user details along with a signed JWT token.',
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
            description: 'Login successful. Authenticated session token issued.',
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
          401: {
            description: 'Unauthorized - invalid email or password',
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
        summary: 'Request password reset OTP via email',
        description: `
Generates a cryptographically strong 6-digit numeric OTP, stores the bcrypt hash in the \`password_resets\` table with a configurable expiration window (\`OTP_EXPIRY_MINUTES\`), and emails it to the user.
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
            description: 'OTP generated and dispatched successfully',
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
Validates the submitted 6-digit OTP against active, unexpired records for the email. Upon verification, the merchant's password is reset to the new hashed password and the OTP is marked as used.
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
            description: 'Password reset successfully',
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
