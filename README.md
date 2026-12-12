# Atom Backend API

A production-ready, scalable Express.js authentication service connected to **Neon Serverless PostgreSQL**, architected for deployment on **Vercel** serverless functions.

---

## 🌟 Key Features

- **Neon Serverless PostgreSQL Integration**: Connection pooling with SSL support (`sslmode=require`).
- **Vercel Serverless Ready**: Native `api/index.js` entrypoint and `vercel.json` rewrites.
- **Robust Authentication**:
  - **Signup + Email OTP Verification**: Registers merchant (`verified: false`) and dispatches a 6-digit OTP; signed JWT Bearer token is issued upon OTP verification (`POST /api/v1/auth/verify-otp`) when `verified` becomes `true`.
  - **Login**: Authenticates credentials; issues a signed JWT Bearer token if `verified = true`, or sends a verification OTP to email and returns `user` + `otpTimer` (without `auth`) if `verified = false`.
  - **Forgot Password**: Marks `verified = false`, sends a 6-digit OTP via email, and returns an expiration timer (`expiresInMinutes`, `expiresInSeconds`, `expiresAt`).
  - **Reset Password**: Verifies OTP, updates the password, restores `verified = true`, and prompts the user to log in again.
  - **Protected Profile Route**: Demonstrates JWT Bearer verification middleware.
- **Interactive Swagger Documentation**: Full OpenAPI 3.0 specification served via Swagger UI at `/api/docs` and `/docs` (CDN-enabled for Vercel serverless compatibility).
- **Enterprise Best Practices**:
  - Layered architecture (`controllers`, `services`, `routes`, `middlewares`, `validators`, `utils`).
  - Strict input validation powered by **Zod**.
  - Consistent structured JSON responses (`ApiResponse`) and centralized error handling (`ApiError`).
  - Security hardening with **Helmet** and **CORS**.
  - Automated smoke test suite.

---

## 📁 Project Structure

```text
atom-backend/
├── api/
│   └── index.js                   # Vercel serverless function entry point
├── src/
│   ├── config/
│   │   ├── db.js                  # Neon PostgreSQL connection pool
│   │   └── env.js                 # Environment variable configurations
│   ├── controllers/
│   │   └── auth.controller.js     # Request & response controllers
│   ├── db/
│   │   ├── init.js                # Database migration runner
│   │   └── schema.sql             # PostgreSQL schema definition
│   ├── docs/
│   │   └── swagger.js             # OpenAPI 3.0 specs & Swagger UI router
│   ├── middlewares/
│   │   ├── auth.middleware.js     # JWT Bearer verification middleware
│   │   ├── error.middleware.js    # Global error handling & 404 handler
│   │   └── validate.middleware.js # Zod validation middleware
│   ├── routes/
│   │   ├── auth.routes.js         # Authentication route definitions
│   │   └── index.js               # Root API router & health check
│   ├── services/
│   │   ├── auth.service.js        # Core business logic & database queries
│   │   └── mail.service.js        # Nodemailer OTP email service
│   ├── utils/
│   │   ├── apiError.js            # Standard operational error class
│   │   ├── apiResponse.js         # Standard success response formatter
│   │   ├── asyncHandler.js        # Async route handler wrapper
│   │   └── otp.js                 # Cryptographically secure OTP generator
│   ├── app.js                     # Express app configuration & middlewares
│   └── server.js                  # Local development server entry point
├── tests/
│   └── smoke-test.js              # Automated API test suite
├── .env.example                   # Template environment variables
├── package.json                   # NPM configuration and dependencies
├── vercel.json                    # Vercel deployment configuration
└── README.md                      # Documentation
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js** >= 18.x
- A free **Neon PostgreSQL** database account at [neon.tech](https://neon.tech)

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```

Update your `.env` file with your credentials:
```env
PORT=5000
NODE_ENV=development

# Paste your Neon connection string (ensure sslmode=require)
DATABASE_URL=postgresql://[user]:[password]@[neon_hostname]/[dbname]?sslmode=require

# JWT Configuration:
# - Set to 'never' (or 'false') for permanent tokens that never expire
# - Set to any duration like '1d', '7d', '30d', '24h' to dynamically re-enable expiration
JWT_SECRET=super_secret_jwt_key_at_least_32_characters_long
JWT_EXPIRES_IN=never

# OTP Configuration
OTP_EXPIRY_MINUTES=10

# Optional SMTP Settings (If empty, OTPs will print to your console for testing)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
FROM_EMAIL="Atom App" <no-reply@atomapp.com>
```

### 4. Run Neon Database Migrations
Create the `users` and `otp_verifications` tables in Neon:
```bash
npm run db:migrate
```

### 5. Start the Server Locally
```bash
# Development mode with hot-reloading
npm run dev

# Or production mode
npm start
```
The server will start at `http://localhost:5000`.

---

## 🧪 Running Tests

Execute the automated test suite:
```bash
npm test
```

---

## ☁️ Deploying to Vercel

### Option 1: Using the Vercel CLI
1. Install Vercel CLI globally (if not installed):
   ```bash
   npm install -g vercel
   ```
2. Deploy to preview:
   ```bash
   vercel
   ```
3. Deploy to production:
   ```bash
   vercel --prod
   ```

### Option 2: Using GitHub & Vercel Dashboard
1. Push your repository to GitHub.
2. In the [Vercel Dashboard](https://vercel.com/dashboard), click **Add New** -> **Project** and import your repo.
3. In **Settings -> Environment Variables**, add:
   - `DATABASE_URL` (Your Neon DB connection string)
   - `JWT_SECRET`
   - `JWT_EXPIRES_IN`
   - `OTP_EXPIRY_MINUTES`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `FROM_EMAIL` (if using live email)
4. Click **Deploy**. Vercel will automatically route all requests to `api/index.js`.

---

## 📖 Interactive Swagger Documentation

The application exposes an interactive OpenAPI 3.0 Swagger UI:
- **Swagger UI**: [`/api/docs`](http://localhost:5000/api/docs) or [`/docs`](http://localhost:5000/docs)
- **Raw OpenAPI JSON Spec**: [`/api/docs/spec.json`](http://localhost:5000/api/docs/spec.json)

> **Note for Vercel Serverless**: Swagger UI assets are loaded via high-speed CDNs to ensure 100% reliability in serverless environments where local `node_modules` static assets are not bundled.

---

## 📡 REST API Reference

### Response Format Standard

#### Success Response
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Operation successful",
  "data": { ... }
}
```

#### Error Response
```json
{
  "success": false,
  "statusCode": 400,
  "message": "Validation failed",
  "errors": [
    {
      "field": "email",
      "message": "Invalid email address format"
    }
  ]
}
```

---

### 1. Merchant Signup
Registers a new merchant/shop owner with `verified: false` and sends a 6-digit verification OTP to the email.

- **Method**: `POST`
- **URL**: `/api/v1/auth/signup`
- **Request Body**:
```json
{
  "ownerName": "Alice Walker",
  "shopName": "Walker Organic Groceries",
  "email": "alice@walkergroceries.com",
  "phoneNumber": "+1-555-0199",
  "address": {
    "verbalAddress": "Suite 400, 120 Market Street, San Francisco, CA",
    "latitude": 37.7937,
    "longitude": -122.3965
  },
  "password": "SecurePassword123",
  "device_id": "550e8400-e29b-41d4-a716-446655440000"
}
```
- **Response `201 Created`**:
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Merchant account registered successfully. An OTP has been sent to your email for verification.",
  "data": {
    "user": {
      "id": 1,
      "ownerName": "Alice Walker",
      "shopName": "Walker Organic Groceries",
      "email": "alice@walkergroceries.com",
      "phoneNumber": "+1-555-0199",
      "address": {
        "verbalAddress": "Suite 400, 120 Market Street, San Francisco, CA",
        "latitude": 37.7937,
        "longitude": -122.3965
      },
      "verified": false,
      "isActive": true,
      "createdAt": "2026-12-01T06:18:00.000Z",
      "updatedAt": "2026-12-01T06:18:00.000Z"
    },
    "otpTimer": {
      "expiresInMinutes": 10,
      "expiresInSeconds": 600,
      "expiresAt": "2026-12-01T06:28:00.000Z"
    }
  }
}
```

---

### 2. Verify Email OTP (Issues Bearer Token)
Verifies the signup OTP, marks `verified: true` in the `users` table, and issues a signed JWT Bearer token.

- **Method**: `POST`
- **URL**: `/api/v1/auth/verify-otp`
- **Request Body**:
```json
{
  "email": "alice@walkergroceries.com",
  "otp": "492817"
}
```
- **Response `200 OK`**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Email verified successfully and signed JWT Bearer token issued.",
  "data": {
    "user": {
      "id": 1,
      "ownerName": "Alice Walker",
      "shopName": "Walker Organic Groceries",
      "email": "alice@walkergroceries.com",
      "phoneNumber": "+1-555-0199",
      "address": {
        "verbalAddress": "Suite 400, 120 Market Street, San Francisco, CA",
        "latitude": 37.7937,
        "longitude": -122.3965
      },
      "verified": true,
      "isActive": true,
      "createdAt": "2026-12-01T06:18:00.000Z",
      "updatedAt": "2026-12-01T06:19:00.000Z"
    },
    "auth": {
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "expiresIn": "never",
      "tokenType": "Bearer"
    }
  }
}
```

---

### 3. Resend Verification OTP
Resends a fresh email verification OTP for unverified accounts.

- **Method**: `POST`
- **URL**: `/api/v1/auth/resend-otp`
- **Request Body**:
```json
{
  "email": "alice@walkergroceries.com"
}
```

---

### 4. Merchant Login
Authenticates a merchant with email and password. If `verified` is `true`, returns both `user` and `auth` token; if `verified` is `false`, sends a verification OTP to the user's email and returns `user` + `otpTimer` with no `auth` data (so the user can verify via `/api/v1/auth/verify-otp`).

- **Method**: `POST`
- **URL**: `/api/v1/auth/login`
- **Request Body**:
```json
{
  "email": "alice@walkergroceries.com",
  "password": "SecurePassword123",
  "device_id": "550e8400-e29b-41d4-a716-446655440000"
}
```
- **Response `200 OK` (When `verified: true`)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Login successful. Authenticated session token issued.",
  "data": {
    "user": {
      "id": 1,
      "ownerName": "Alice Walker",
      "shopName": "Walker Organic Groceries",
      "email": "alice@walkergroceries.com",
      "phoneNumber": "+1-555-0199",
      "address": {
        "verbalAddress": "Suite 400, 120 Market Street, San Francisco, CA",
        "latitude": 37.7937,
        "longitude": -122.3965
      },
      "verified": true,
      "isActive": true,
      "createdAt": "2026-12-01T06:18:00.000Z",
      "updatedAt": "2026-12-01T06:19:00.000Z"
    },
    "auth": {
      "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "expiresIn": "never",
      "tokenType": "Bearer"
    }
  }
}
```
- **Response `200 OK` (When `verified: false`)**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Account is not verified. A verification OTP has been sent to your email. Please verify via OTP to receive an authentication token.",
  "data": {
    "user": {
      "id": 1,
      "ownerName": "Alice Walker",
      "shopName": "Walker Organic Groceries",
      "email": "alice@walkergroceries.com",
      "phoneNumber": "+1-555-0199",
      "address": {
        "verbalAddress": "Suite 400, 120 Market Street, San Francisco, CA",
        "latitude": 37.7937,
        "longitude": -122.3965
      },
      "verified": false,
      "isActive": true,
      "createdAt": "2026-12-01T06:18:00.000Z",
      "updatedAt": "2026-12-01T06:18:00.000Z"
    },
    "otpTimer": {
      "expiresInMinutes": 10,
      "expiresInSeconds": 600,
      "expiresAt": "2026-12-01T06:28:00.000Z"
    }
  }
}
```

---

### 4b. Device Logout (Protected)
Removes the provided `device_id` from the user's `device_info` array to free up an allowed device slot.

- **Method**: `POST`
- **URL**: `/api/v1/auth/logout`
- **Headers**:
  ```text
  Authorization: Bearer <your_jwt_token>
  ```
- **Request Body**:
```json
{
  "device_id": "550e8400-e29b-41d4-a716-446655440000"
}
```
- **Response `200 OK`**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Logged out from device successfully.",
  "data": {
    "deviceInfo": {
      "id": 1,
      "userId": 1,
      "devices": [],
      "allowedDevices": 1
    }
  }
}
```

---

### 5. Forgot Password (Request OTP & Mark Unverified)
Marks `verified: false` in the `users` table, sends a secure 6-digit OTP to the registered email address, and returns the OTP expiration timer.

- **Method**: `POST`
- **URL**: `/api/v1/auth/forgot-password`
- **Request Body**:
```json
{
  "email": "alice@walkergroceries.com"
}
```
- **Response `200 OK`**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Password reset OTP has been sent successfully to alice@walkergroceries.com. Account verification reset until password change is completed.",
  "data": {
    "email": "alice@walkergroceries.com",
    "verified": false,
    "expiresInMinutes": 10,
    "expiresInSeconds": 600,
    "expiresAt": "2026-12-01T06:28:00.000Z"
  }
}
```

---

### 6. Reset Password (Verify OTP & Change Password)
Validates the OTP, updates the account password, restores `verified: true`, and prompts the user to try logging in again.

- **Method**: `POST`
- **URL**: `/api/v1/auth/reset-password`
- **Request Body**:
```json
{
  "email": "alice@walkergroceries.com",
  "otp": "492817",
  "newPassword": "NewStrongPassword456"
}
```
- **Response `200 OK`**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Password has been reset successfully. Please try logging in again with your new password.",
  "data": {
    "email": "alice@walkergroceries.com"
  }
}
```

---

### 5. Get Merchant Profile (Protected)
Retrieves the logged-in merchant's profile. Requires JWT Bearer token in the `Authorization` header.

- **Method**: `GET`
- **URL**: `/api/v1/auth/me`
- **Headers**:
  ```text
  Authorization: Bearer <your_jwt_token>
  ```
- **Response `200 OK`**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Current merchant profile retrieved successfully.",
  "data": {
    "user": {
      "id": 1,
      "ownerName": "Alice Walker",
      "shopName": "Walker Organic Groceries",
      "email": "alice@walkergroceries.com",
      "phoneNumber": "+1-555-0199",
      "address": {
        "verbalAddress": "Suite 400, 120 Market Street, San Francisco, CA",
        "latitude": 37.7937,
        "longitude": -122.3965
      },
      "isActive": true,
      "createdAt": "2026-11-29T13:20:00.000Z",
      "updatedAt": "2026-11-29T13:20:00.000Z"
    }
  }
}
```

---

### 5b. Get Access Permissions & Limits Token (Protected, RS256)
Validates the `time` query parameter (epoch seconds, not older than 10 minutes), checks `users.is_active` and `users.validity` (default `now + 6 hours` in IST), and returns an RS256 JWT signed with `ACCESS_JWT_PRIVATE_KEY`:
- `is_active = false`: `activity: false`, default `limits`, all `features: false`.
- `is_active = true` and `validity` expired: `activity: true`, default `limits`, all `features: false`.
- `is_active = true` and `validity` in future: `activity: true`, `limits` and `features` from `access_info`.

- **Method**: `GET`
- **URL**: `/api/v1/auth/access-info?time=1796563500`
- **Headers**:
  ```text
  Authorization: Bearer <your_jwt_token>
  ```
- **Response `200 OK`**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Access permissions token issued successfully.",
  "data": {
    "token": "<rs256_signed_jwt>",
    "algorithm": "RS256",
    "expiresIn": "7d",
    "tokenType": "Bearer"
  }
}
```

---

### 5c. Request Account Deletion (Protected)
Marks `is_active = false` in the `users` table and sends a confirmation email to the user.

- **Method**: `DELETE`
- **URL**: `/api/v1/auth/account`
- **Headers**:
  ```text
  Authorization: Bearer <your_jwt_token>
  ```
- **Response `200 OK`**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Account deletion request processed. Your account has been deactivated and a confirmation email has been sent.",
  "data": {
    "email": "alice@walkergroceries.com",
    "isActive": false
  }
}
```

---

### 6. Health Check
- **Method**: `GET`
- **URL**: `/api/v1/health`
- **Response `200 OK`**:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Service is operating normally.",
  "data": {
    "status": "healthy",
    "timestamp": "2026-11-29T13:25:00.000Z",
    "uptime": 45.2,
    "service": "atom-backend"
  }
}
```
