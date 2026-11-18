const dotenv = require('dotenv');
const mongoose = require('mongoose');
const express = require('express');
const cookieParser = require('cookie-parser');
const userRoutes = require('../routes/userRoutes');
const User = require('../models/User');
const { generateToken } = require('../utils/jwt');

dotenv.config();

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/users', userRoutes);

const run = async () => {
  let server;
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    process.stdout.write('Connected to MongoDB for user profile testing\n');

    server = app.listen(5013);
    const baseUrl = 'http://localhost:5013/api/users';

    const testUser = await User.create({
      name: 'Initial Name',
      email: `profile.test.${Date.now()}@fixmate.test`,
      password: 'HashedPassword123',
      role: 'technician',
      phone: '01711111111',
      area: 'Dhanmondi',
      bio: 'Initial bio'
    });

    const userToken = generateToken({
      id: testUser._id.toString(),
      email: testUser.email,
      role: testUser.role,
      name: testUser.name
    });

    const resGet = await fetch(`${baseUrl}/profile`, {
      headers: { Authorization: `Bearer ${userToken}` }
    });
    if (resGet.status !== 200) {
      throw new Error(`Profile retrieval failed: ${resGet.status}`);
    }
    const getData = await resGet.json();
    if (getData.user.name !== 'Initial Name') {
      throw new Error('Initial profile name mismatch');
    }
    process.stdout.write('User profile retrieval: PASSED\n');

    const resUpdate = await fetch(`${baseUrl}/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userToken}`
      },
      body: JSON.stringify({
        name: 'Updated Technician Name',
        phone: '01899999999',
        area: 'Gulshan 1, Dhaka',
        bio: 'Certified master technician with 8 years experience',
        image: 'https://images.unsplash.com/new-avatar',
        email: 'hacked.email@fake.test',
        role: 'admin'
      })
    });
    if (resUpdate.status !== 200) {
      throw new Error(`Profile update failed: ${resUpdate.status}`);
    }
    const updateData = await resUpdate.json();
    if (
      updateData.user.name !== 'Updated Technician Name' ||
      updateData.user.phone !== '01899999999' ||
      updateData.user.area !== 'Gulshan 1, Dhaka' ||
      updateData.user.image !== 'https://images.unsplash.com/new-avatar'
    ) {
      throw new Error('Allowed profile fields were not updated properly');
    }

    if (updateData.user.email === 'hacked.email@fake.test' || updateData.user.role === 'admin') {
      throw new Error('Security failure: read-only email or role field was modified via profile update');
    }
    process.stdout.write('Profile update & read-only field security: PASSED\n');

    await User.deleteOne({ _id: testUser._id });
    process.stdout.write('User profile test records cleaned up\n');

    server.close();
    await mongoose.disconnect();
    process.stdout.write('User Profile Endpoints: 100% PASSED\n');
    process.exit(0);
  } catch (err) {
    process.stderr.write(`Profile test error: ${err.message}\n`);
    if (server) server.close();
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    process.exit(1);
  }
};

run();
