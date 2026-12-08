import http from 'http';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import { generateToken } from '../src/services/auth.service.js';
import { config } from '../src/config/env.js';

const runTests = async () => {
  const server = http.createServer(app);

  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = process.env.TEST_BASE_URL || `http://localhost:${port}`;
  console.log(`[Test Runner] Testing target: ${baseUrl}`);

  let passed = 0;
  let failed = 0;

  const assert = (condition, message) => {
    if (condition) {
      console.log(`  PASS: ${message}`);
      passed++;
    } else {
      console.error(`  FAIL: ${message}`);
      failed++;
    }
  };

  try {
    // Test 1: Health check endpoint
    console.log('\n--- Test 1: Health Check GET /api/v1/health ---');
    const healthRes = await fetch(`${baseUrl}/api/v1/health`);
    const healthData = await healthRes.json();
    assert(healthRes.status === 200, 'Status is 200');
    assert(healthData.success === true, 'Response success is true');
    assert(healthData.data.service === 'atom-backend', 'Service name is atom-backend');

    // Test 2: Validation rejection on empty signup payload
    console.log('\n--- Test 2: Validation on Empty Signup POST /api/v1/auth/signup ---');
    const signupInvalidRes = await fetch(`${baseUrl}/api/v1/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const signupInvalidData = await signupInvalidRes.json();
    assert(signupInvalidRes.status === 400, 'Status is 400 Bad Request');
    assert(signupInvalidData.success === false, 'success flag is false');
    assert(Array.isArray(signupInvalidData.errors), 'Errors is an array of validation issues');
    assert(signupInvalidData.errors.length >= 5, 'Contains validation errors for required fields');

    // Test 3: Validation rejection on invalid coordinates & email
    console.log('\n--- Test 3: Validation on Invalid Coordinates & Email ---');
    const badCoordRes = await fetch(`${baseUrl}/api/v1/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ownerName: 'John Doe',
        shopName: 'John Superstore',
        email: 'invalid-email-format',
        phoneNumber: '12345',
        address: {
          verbalAddress: '123 Main St',
          latitude: 150, // invalid latitude > 90
          longitude: 50,
        },
        password: '123', // < 6 chars
      }),
    });
    const badCoordData = await badCoordRes.json();
    assert(badCoordRes.status === 400, 'Status is 400 Bad Request');
    const fieldsWithErrors = badCoordData.errors.map((e) => e.field);
    assert(fieldsWithErrors.includes('email'), 'Caught invalid email');
    assert(fieldsWithErrors.includes('address.latitude'), 'Caught invalid latitude (>90)');
    assert(fieldsWithErrors.includes('password'), 'Caught short password (<6)');

    // Test 4: 404 Route handling
    console.log('\n--- Test 4: 404 Not Found Handler ---');
    const notFoundRes = await fetch(`${baseUrl}/api/v1/unknown-endpoint`);
    const notFoundData = await notFoundRes.json();
    assert(notFoundRes.status === 404, 'Status is 404');
    assert(notFoundData.success === false, 'success is false');

    // Test 5: Protected route rejection without token
    console.log('\n--- Test 5: Protected Route GET /api/v1/auth/me without token ---');
    const meRes = await fetch(`${baseUrl}/api/v1/auth/me`);
    const meData = await meRes.json();
    assert(meRes.status === 401, 'Status is 401 Unauthorized');
    assert(meData.success === false, 'success is false');

    // Test 6: Never-expiring JWT token generation & payload verification
    console.log('\n--- Test 6: Never-Expiring JWT Token Verification ---');
    const mockUser = {
      id: 99,
      email: 'test@merchant.com',
      shopName: 'Test Shop',
      ownerName: 'Test Owner',
    };
    const session = generateToken(mockUser);
    assert(session.expiresIn === 'never', 'session.expiresIn reported as "never"');
    const decoded = jwt.verify(session.token, config.jwt.secret);
    assert(decoded.id === 99, 'Decoded user ID is 99');
    assert(decoded.exp === undefined, 'Decoded JWT has NO "exp" claim (never expires)');
    assert(decoded.iat !== undefined, 'Decoded JWT contains valid "iat" timestamp');

    // Test 7: Dynamic Environment Switch to Expiring Token (e.g. '7d' or '1d')
    console.log('\n--- Test 7: Dynamic Env Switch to Expiring Mode ---');
    config.jwt.expiresIn = '7d';
    const expiringSession = generateToken(mockUser);
    assert(expiringSession.expiresIn === '7d', 'expiresIn dynamically switches to "7d"');
    const decodedExpiring = jwt.verify(expiringSession.token, config.jwt.secret);
    assert(decodedExpiring.exp !== undefined, 'Decoded JWT HAS "exp" claim when set to "7d"');
    assert(decodedExpiring.exp > decodedExpiring.iat, 'exp timestamp is in the future');
    
    // Switch back to never
    config.jwt.expiresIn = 'never';
    const backToNeverSession = generateToken(mockUser);
    assert(backToNeverSession.expiresIn === 'never', 'Successfully toggled back to "never"');

    // Test 8: Swagger API Documentation Endpoints
    console.log('\n--- Test 8: Swagger Documentation Endpoints ---');
    const swaggerSpecRes = await fetch(`${baseUrl}/api/docs/spec.json`);
    const swaggerSpecData = await swaggerSpecRes.json();
    assert(swaggerSpecRes.status === 200, 'GET /api/docs/spec.json returns 200');
    assert(swaggerSpecData.openapi === '3.0.0', 'OpenAPI version is 3.0.0');
    assert(swaggerSpecData.paths['/api/v1/auth/signup'] !== undefined, 'Swagger spec includes signup path');
    assert(swaggerSpecData.paths['/api/v1/auth/verify-otp'] !== undefined, 'Swagger spec includes verify-otp path');
    assert(swaggerSpecData.paths['/api/v1/auth/resend-otp'] !== undefined, 'Swagger spec includes resend-otp path');
    assert(swaggerSpecData.paths['/api/v1/auth/login'] !== undefined, 'Swagger spec includes login path');
    assert(swaggerSpecData.paths['/api/v1/auth/logout'] !== undefined, 'Swagger spec includes logout path');
    assert(swaggerSpecData.paths['/api/v1/auth/forgot-password'] !== undefined, 'Swagger spec includes forgot-password path');
    assert(swaggerSpecData.paths['/api/v1/auth/reset-password'] !== undefined, 'Swagger spec includes reset-password path');
    assert(swaggerSpecData.paths['/api/v1/auth/me'] !== undefined, 'Swagger spec includes /me path');
    assert(swaggerSpecData.paths['/api/v1/auth/access-info'] !== undefined, 'Swagger spec includes /access-info path');
    assert(swaggerSpecData.paths['/api/v1/auth/account'] !== undefined, 'Swagger spec includes /account path');

    const swaggerUiRes = await fetch(`${baseUrl}/api/docs/`);
    assert(swaggerUiRes.status === 200, 'GET /api/docs/ returns 200 Swagger UI HTML');
    const swaggerHtml = await swaggerUiRes.text();
    assert(swaggerHtml.includes('swagger-ui'), 'Swagger UI HTML contains swagger-ui container');

    // Test 9: Validation on verify-otp and resend-otp
    console.log('\n--- Test 9: Validation on /verify-otp and /resend-otp ---');
    const verifyInvalidRes = await fetch(`${baseUrl}/api/v1/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bad-email', otp: '12' }),
    });
    const verifyInvalidData = await verifyInvalidRes.json();
    assert(verifyInvalidRes.status === 400, 'POST /verify-otp rejects invalid payload with 400');
    assert(verifyInvalidData.errors.some((e) => e.field === 'email'), 'Caught invalid email in verify-otp');
    assert(verifyInvalidData.errors.some((e) => e.field === 'otp'), 'Caught invalid OTP length in verify-otp');

    const resendInvalidRes = await fetch(`${baseUrl}/api/v1/auth/resend-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email' }),
    });
    assert(resendInvalidRes.status === 400, 'POST /resend-otp rejects invalid email with 400');

    // Test 10: Validation on device_id UUID in signup and login
    console.log('\n--- Test 10: Validation on device_id UUID ---');
    const loginInvalidDeviceRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'user@example.com',
        password: 'Password123',
        device_id: 'not-a-valid-uuid',
      }),
    });
    const loginInvalidDeviceData = await loginInvalidDeviceRes.json();
    assert(loginInvalidDeviceRes.status === 400, 'POST /login rejects invalid device_id UUID with 400');
    assert(
      loginInvalidDeviceData.errors.some((e) => e.field === 'device_id'),
      'Caught invalid device_id UUID in login'
    );

    // Test 11: Protected logout route rejects unauthenticated requests
    console.log('\n--- Test 11: Protected Route POST /api/v1/auth/logout without token ---');
    const logoutUnauthRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device_id: '550e8400-e29b-41d4-a716-446655440000' }),
    });
    assert(logoutUnauthRes.status === 401, 'POST /logout without token returns 401 Unauthorized');

    // Test 12: Protected access-info route rejects unauthenticated requests & validates ?time=
    console.log('\n--- Test 12: Protected Route GET /api/v1/auth/access-info ---');
    const accessUnauthRes = await fetch(`${baseUrl}/api/v1/auth/access-info`);
    assert(accessUnauthRes.status === 401, 'GET /access-info without token returns 401 Unauthorized');

    const mockToken = generateToken(mockUser).token;
    const accessMissingTimeRes = await fetch(`${baseUrl}/api/v1/auth/access-info`, {
      headers: { Authorization: `Bearer ${mockToken}` },
    });
    assert(accessMissingTimeRes.status === 400, 'GET /access-info without ?time= returns 400');

    const staleEpoch = Math.floor(Date.now() / 1000) - 700; // > 10 minutes in past
    const accessStaleTimeRes = await fetch(`${baseUrl}/api/v1/auth/access-info?time=${staleEpoch}`, {
      headers: { Authorization: `Bearer ${mockToken}` },
    });
    assert(accessStaleTimeRes.status === 400, 'GET /access-info with ?time > 10 min old returns 400');

    // Test 13: Protected DELETE /api/v1/auth/account without token
    console.log('\n--- Test 13: Protected Route DELETE /api/v1/auth/account without token ---');
    const deleteUnauthRes = await fetch(`${baseUrl}/api/v1/auth/account`, {
      method: 'DELETE',
    });
    assert(deleteUnauthRes.status === 401, 'DELETE /account without token returns 401 Unauthorized');

    console.log(`\n[Test Summary] ${passed} passed, ${failed} failed.`);
    if (failed > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error('[Test Error]:', err);
    process.exit(1);
  } finally {
    server.close();
  }
};

runTests();
