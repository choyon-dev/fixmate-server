const dotenv = require('dotenv');
const mongoose = require('mongoose');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const User = require('../models/User');
const Service = require('../models/Service');
const serviceRoutes = require('../routes/serviceRoutes');
const { generateToken } = require('../utils/jwt');

dotenv.config();

const app = express();
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:3000')
  .split(',')
  .map((url) => url.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (
        allowedOrigins.includes(origin) ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:')
      ) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);
app.use(express.json());
app.use(cookieParser());
app.use('/api/services', serviceRoutes);

const run = async () => {
  let server;
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    server = app.listen(5016);
    const host = 'http://localhost:5016';

    if (User.collection.collectionName !== 'users') {
      throw new Error(`Expected collection 'users', got ${User.collection.collectionName}`);
    }
    const testUser = new User({
      name: 'Schema Test',
      email: 'schema@test.com',
      password: 'HashedPassword123'
    });
    if (testUser.emailVerified !== false) {
      throw new Error('BetterAuth compatibility field emailVerified missing or default incorrect');
    }
    process.stdout.write('1. BetterAuth Collection & Schema Alignment: PASSED\n');

    const resCorsLocal = await fetch(`${host}/api/services`, {
      headers: { Origin: 'http://localhost:3000' }
    });
    if (resCorsLocal.headers.get('access-control-allow-origin') !== 'http://localhost:3000') {
      throw new Error('CORS header missing for localhost:3000');
    }

    const resCorsIp = await fetch(`${host}/api/services`, {
      headers: { Origin: 'http://127.0.0.1:3000' }
    });
    if (resCorsIp.headers.get('access-control-allow-origin') !== 'http://127.0.0.1:3000') {
      throw new Error('CORS header missing for 127.0.0.1:3000');
    }
    process.stdout.write('2. Dynamic Multi-Origin CORS Validation: PASSED\n');

    const pendingService = await Service.create({
      title: 'Draft Unapproved Service',
      category: 'Smartphone',
      description: 'Draft repair description',
      image: 'https://images.unsplash.com/draft',
      basePrice: 50,
      estimatedDuration: '1 hr',
      serviceMode: 'Home Visit',
      serviceArea: 'Dhanmondi',
      technicianName: 'Owner Tech',
      technicianEmail: 'owner.tech@test.com',
      approvalStatus: 'pending',
      isAvailable: true
    });

    const ownerToken = generateToken({
      id: 'owner_id',
      email: 'owner.tech@test.com',
      role: 'technician',
      name: 'Owner Tech'
    });

    const foreignToken = generateToken({
      id: 'foreign_id',
      email: 'other@test.com',
      role: 'customer',
      name: 'Other'
    });

    const resGuest = await fetch(`${host}/api/services/${pendingService._id}`);
    if (resGuest.status !== 404) throw new Error(`Expected 404 for guest viewing unapproved service, got ${resGuest.status}`);

    const resForeignCust = await fetch(`${host}/api/services/${pendingService._id}`, {
      headers: { Authorization: `Bearer ${foreignToken}` }
    });
    if (resForeignCust.status !== 404) throw new Error(`Expected 404 for foreign customer viewing unapproved service, got ${resForeignCust.status}`);

    const resOwner = await fetch(`${host}/api/services/${pendingService._id}`, {
      headers: { Authorization: `Bearer ${ownerToken}` }
    });
    if (resOwner.status !== 200) throw new Error(`Expected 200 for owner viewing pending service, got ${resOwner.status}`);
    process.stdout.write('3. Unapproved Service Visibility Security Check: PASSED\n');

    await Service.deleteOne({ _id: pendingService._id });
    server.close();
    await mongoose.disconnect();
    process.stdout.write('CORS & Security verification: 100% PASSED\n');
    process.exit(0);
  } catch (err) {
    process.stderr.write(`CORS and Security test error: ${err.message}\n`);
    if (server) server.close();
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    process.exit(1);
  }
};

run();
