const dotenv = require('dotenv');
const mongoose = require('mongoose');
const express = require('express');
const cookieParser = require('cookie-parser');
const adminRoutes = require('../routes/adminRoutes');
const User = require('../models/User');
const Payment = require('../models/Payment');
const Booking = require('../models/Booking');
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
    process.stdout.write('Connected to MongoDB for admin analytics testing\n');

    server = app.listen(5012);
    const baseUrl = 'http://localhost:5012/api/admin';

    const testAdmin = await User.create({
      name: 'Analytics Admin',
      email: `admin.analytics.${Date.now()}@fixmate.test`,
      password: 'HashedAdminPass123',
      role: 'admin'
    });

    const adminToken = generateToken({
      id: testAdmin._id.toString(),
      email: testAdmin.email,
      role: 'admin',
      name: testAdmin.name
    });

    const service = await Service.create({
      title: 'Analytics Service Test',
      category: 'TV',
      description: 'Analytics test',
      image: 'https://images.unsplash.com/tv',
      basePrice: 50,
      estimatedDuration: '1 hr',
      serviceMode: 'Home Visit',
      serviceArea: 'Dhanmondi',
      technicianName: 'Tech Analytics',
      technicianEmail: 'tech.analytics@test.com',
      approvalStatus: 'approved',
      isAvailable: true
    });

    const booking = await Booking.create({
      serviceId: service._id,
      serviceTitle: service.title,
      serviceImage: service.image,
      category: service.category,
      basePrice: 50,
      technicianName: service.technicianName,
      technicianEmail: service.technicianEmail,
      customerName: 'Cust Analytics',
      customerEmail: 'cust.analytics@test.com',
      customerPhone: '01700001111',
      address: 'Dhanmondi',
      preferredDate: new Date(),
      problemDescription: 'Analytics testing description for twenty characters',
      status: 'completed',
      finalAmount: 150,
      paymentStatus: 'paid',
      statusHistory: [{ status: 'paid', changedAt: new Date(), changedBy: 'admin' }]
    });

    const payment = await Payment.create({
      bookingId: booking._id,
      serviceTitle: booking.serviceTitle,
      customerName: booking.customerName,
      customerEmail: booking.customerEmail,
      technicianName: booking.technicianName,
      technicianEmail: booking.technicianEmail,
      amount: 150,
      currency: 'usd',
      transactionId: `txn_analytics_${Date.now()}`,
      stripeSessionId: `cs_analytics_${Date.now()}`,
      paymentStatus: 'paid',
      paidAt: new Date()
    });

    const resStats = await fetch(`${baseUrl}/stats`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    if (resStats.status !== 200) {
      throw new Error(`Admin stats request failed: ${resStats.status}`);
    }
    const statsData = await resStats.json();
    if (typeof statsData.stats.totalUsers !== 'number' || statsData.stats.totalRevenue < 150) {
      throw new Error('Stats numerical calculation failed');
    }
    process.stdout.write('Admin platform statistics calculation: PASSED\n');

    const resBookings = await fetch(`${baseUrl}/bookings`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const bData = await resBookings.json();
    if (!bData.bookings.some((b) => b._id === booking._id.toString())) {
      throw new Error('Created booking not found in admin bookings audit');
    }
    process.stdout.write('Admin global bookings audit: PASSED\n');

    const resPayments = await fetch(`${baseUrl}/payments`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const pData = await resPayments.json();
    if (!pData.payments.some((p) => p._id === payment._id.toString()) || pData.totalRevenue < 150) {
      throw new Error('Created payment not found in admin payments ledger or total revenue incorrect');
    }
    process.stdout.write('Admin transactions ledger & aggregate revenue: PASSED\n');

    await Payment.deleteOne({ _id: payment._id });
    await Booking.deleteOne({ _id: booking._id });
    await Service.deleteOne({ _id: service._id });
    await User.deleteOne({ _id: testAdmin._id });
    process.stdout.write('Admin analytics test records cleaned up\n');

    server.close();
    await mongoose.disconnect();
    process.stdout.write('Admin Platform Overview & Revenue Analytics: 100% PASSED\n');
    process.exit(0);
  } catch (err) {
    process.stderr.write(`Admin analytics test error: ${err.message}\n`);
    if (server) server.close();
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    process.exit(1);
  }
};

run();
