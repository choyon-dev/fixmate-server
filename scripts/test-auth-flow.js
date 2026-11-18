const dotenv = require('dotenv');
const mongoose = require('mongoose');
const express = require('express');
const cookieParser = require('cookie-parser');
const authRoutes = require('../routes/authRoutes');
const User = require('../models/User');

dotenv.config();

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/auth', authRoutes);

const run = async () => {
  let server;
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    process.stdout.write('Connected to MongoDB for auth testing\n');

    server = app.listen(5002);
    const baseUrl = 'http://localhost:5002/api/auth';

    const testEmail = `auth_test_${Date.now()}@fixmate.test`;

    const resInvalidPass = await fetch(`${baseUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Bad Pass',
        email: testEmail,
        password: 'weak'
      })
    });
    if (resInvalidPass.status !== 400) {
      throw new Error(`Expected 400 for weak password, got ${resInvalidPass.status}`);
    }
    process.stdout.write('Weak password validation rejected with 400: PASSED\n');

    const resRegister = await fetch(`${baseUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Choyon Customer',
        email: testEmail,
        password: 'SecurePassword123',
        role: 'admin'
      })
    });
    if (resRegister.status !== 201) {
      const data = await resRegister.json();
      throw new Error(`Registration failed with status ${resRegister.status}: ${JSON.stringify(data)}`);
    }
    const regData = await resRegister.json();
    if (regData.user.role !== 'customer') {
      throw new Error(`Expected admin role injection to fallback to customer, got ${regData.user.role}`);
    }
    const setCookieHeader = resRegister.headers.get('set-cookie');
    if (!setCookieHeader || !setCookieHeader.includes('token=')) {
      throw new Error('Token cookie was not set in registration response');
    }
    process.stdout.write('Registration, role safety, and cookie issuance: PASSED\n');

    const resDuplicate = await fetch(`${baseUrl}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Duplicate User',
        email: testEmail,
        password: 'SecurePassword123'
      })
    });
    if (resDuplicate.status !== 409) {
      throw new Error(`Expected 409 for duplicate email, got ${resDuplicate.status}`);
    }
    process.stdout.write('Duplicate email rejection with 409: PASSED\n');

    const resWrongLogin = await fetch(`${baseUrl}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: 'WrongPassword123'
      })
    });
    if (resWrongLogin.status !== 401) {
      throw new Error(`Expected 401 for wrong password, got ${resWrongLogin.status}`);
    }
    process.stdout.write('Invalid password login rejection with 401: PASSED\n');

    const resLogin = await fetch(`${baseUrl}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        password: 'SecurePassword123'
      })
    });
    if (resLogin.status !== 200) {
      throw new Error(`Login failed with status ${resLogin.status}`);
    }
    const loginCookie = resLogin.headers.get('set-cookie');
    const cookieToken = loginCookie.split(';')[0];
    process.stdout.write('Valid login and cookie issuance: PASSED\n');

    const resMe = await fetch(`${baseUrl}/me`, {
      method: 'GET',
      headers: {
        Cookie: cookieToken
      }
    });
    if (resMe.status !== 200) {
      throw new Error(`Fetch /me failed with status ${resMe.status}`);
    }
    const meData = await resMe.json();
    if (meData.user.email !== testEmail) {
      throw new Error(`User email mismatch in /me: expected ${testEmail}, got ${meData.user.email}`);
    }
    process.stdout.write('Authenticated session retrieval /me: PASSED\n');

    await User.deleteOne({ email: testEmail });
    process.stdout.write('Test user cleaned up successfully\n');

    server.close();
    await mongoose.disconnect();
    process.stdout.write('Auth engine verification completed with 100% success\n');
    process.exit(0);
  } catch (err) {
    process.stderr.write(`Auth test error: ${err.message}\n`);
    if (server) server.close();
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    process.exit(1);
  }
};

run();
