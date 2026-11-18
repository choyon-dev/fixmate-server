const dotenv = require('dotenv');
const mongoose = require('mongoose');
const express = require('express');
const cookieParser = require('cookie-parser');
const adminRoutes = require('../routes/adminRoutes');
const User = require('../models/User');
const Service = require('../models/Service');
const { generateToken } = require('../utils/jwt');

dotenv.config();

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/admin', adminRoutes);

const run = async () => {
  let server;
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    process.stdout.write('Connected to MongoDB for admin moderation testing\n');

    server = app.listen(5011);
    const baseUrl = 'http://localhost:5011/api/admin';

    const testAdmin = await User.create({
      name: 'System Admin',
      email: `admin.test.${Date.now()}@fixmate.test`,
      password: 'HashedAdminPass123',
      role: 'admin'
    });

    const testCustomer = await User.create({
      name: 'Promote User',
      email: `cust.promote.${Date.now()}@fixmate.test`,
      password: 'HashedCustPass123',
      role: 'customer'
    });

    const adminToken = generateToken({
      id: testAdmin._id.toString(),
      email: testAdmin.email,
      role: 'admin',
      name: testAdmin.name
    });

    const resUsers = await fetch(`${baseUrl}/users`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    if (resUsers.status !== 200) {
      throw new Error(`Admin user listing failed: ${resUsers.status}`);
    }
    const usersData = await resUsers.json();
    if (usersData.total < 2) {
      throw new Error('User listing count incorrect');
    }
    process.stdout.write('Admin user listing: PASSED\n');

    const resPromote = await fetch(`${baseUrl}/users/${testCustomer._id}/role`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ role: 'technician' })
    });
    if (resPromote.status !== 200) {
      throw new Error(`Role update failed: ${resPromote.status}`);
    }
    const promoteData = await resPromote.json();
    if (promoteData.user.role !== 'technician') {
      throw new Error('User role was not updated to technician');
    }
    process.stdout.write('Admin user role mutation: PASSED\n');

    const resSelfDemote = await fetch(`${baseUrl}/users/${testAdmin._id}/role`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ role: 'customer' })
    });
    if (resSelfDemote.status !== 400) {
      throw new Error(`Expected 400 for admin self-role mutation, got ${resSelfDemote.status}`);
    }
    process.stdout.write('Admin self-demotion prevention: PASSED\n');

    const testService = await Service.create({
      title: 'Water Purifier RO Filter Service',
      category: 'Electrical',
      description: 'Replace carbon filter and membrane',
      image: 'https://images.unsplash.com/water',
      basePrice: 55,
      estimatedDuration: '1 hr',
      serviceMode: 'Home Visit',
      serviceArea: 'Gulshan',
      technicianName: 'Tech Purifier',
      technicianEmail: 'tech.purifier@test.com',
      approvalStatus: 'pending',
      isAvailable: true
    });

    const resServices = await fetch(`${baseUrl}/services?approvalStatus=pending`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const srvData = await resServices.json();
    if (!srvData.services.some((s) => s._id === testService._id.toString())) {
      throw new Error('Pending service not found in admin services query');
    }
    process.stdout.write('Admin service moderation query: PASSED\n');

    const resApprove = await fetch(`${baseUrl}/services/${testService._id}/approval`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({ approvalStatus: 'approved' })
    });
    if (resApprove.status !== 200) {
      throw new Error(`Service approval failed: ${resApprove.status}`);
    }
    const approveData = await resApprove.json();
    if (approveData.service.approvalStatus !== 'approved') {
      throw new Error('Service status was not updated to approved');
    }
    process.stdout.write('Admin service approval action: PASSED\n');

    await User.deleteMany({ _id: { $in: [testAdmin._id, testCustomer._id] } });
    await Service.deleteOne({ _id: testService._id });
    process.stdout.write('Admin test records cleaned up\n');

    server.close();
    await mongoose.disconnect();
    process.stdout.write('Admin User Management & Service Moderation: 100% PASSED\n');
    process.exit(0);
  } catch (err) {
    process.stderr.write(`Admin test error: ${err.message}\n`);
    if (server) server.close();
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    process.exit(1);
  }
};

run();
