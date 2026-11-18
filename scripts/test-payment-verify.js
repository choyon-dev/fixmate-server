const dotenv = require('dotenv');
const mongoose = require('mongoose');
const express = require('express');
const cookieParser = require('cookie-parser');
const paymentRoutes = require('../routes/paymentRoutes');
const Service = require('../models/Service');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const { generateToken } = require('../utils/jwt');

dotenv.config();

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/payments', paymentRoutes);

const run = async () => {
  let server;
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    process.stdout.write('Connected to MongoDB for payment verification testing\n');

    server = app.listen(5009);
    const baseUrl = 'http://localhost:5009/api/payments';

    const custEmail = `cust.verify.${Date.now()}@fixmate.test`;
    const custToken = generateToken({
      id: 'cust_verify',
      email: custEmail,
      role: 'customer',
      name: 'Verify Cust'
    });

    const service = await Service.create({
      title: 'TV Backlight LED Repair',
      category: 'TV',
      description: 'Replace burned out LED strips in backlight array',
      image: 'https://images.unsplash.com/tv',
      basePrice: 70,
      estimatedDuration: '2 hrs',
      serviceMode: 'Home Visit',
      serviceArea: 'Gulshan',
      technicianName: 'Tech TV',
      technicianEmail: 'tech.tv@test.com',
      approvalStatus: 'approved',
      isAvailable: true
    });

    const booking = await Booking.create({
      serviceId: service._id,
      serviceTitle: service.title,
      serviceImage: service.image,
      category: service.category,
      basePrice: service.basePrice,
      technicianName: service.technicianName,
      technicianEmail: service.technicianEmail,
      customerName: 'Verify Cust',
      customerEmail: custEmail,
      customerPhone: '01711112222',
      address: 'Gulshan 2, Dhaka',
      preferredDate: new Date(Date.now() + 86400000),
      problemDescription: 'Sound is working normally but screen has completely black picture with flashlight test showing image',
      status: 'completed',
      finalAmount: 85,
      paymentStatus: 'unpaid',
      statusHistory: [{ status: 'completed', changedAt: new Date(), changedBy: 'tech.tv@test.com' }]
    });

    const mockSessionId = `cs_mock_${Date.now()}_${booking._id}`;

    const resVerify = await fetch(`${baseUrl}/verify?session_id=${mockSessionId}`, {
      headers: { Authorization: `Bearer ${custToken}` }
    });
    if (resVerify.status !== 200) {
      const err = await resVerify.json();
      throw new Error(`Payment verification failed: ${JSON.stringify(err)}`);
    }
    const verifyData = await resVerify.json();
    if (verifyData.payment.amount !== 85 || verifyData.payment.paymentStatus !== 'paid') {
      throw new Error('Payment record fields mismatch');
    }
    process.stdout.write('Payment verification and payment record persistence: PASSED\n');

    const updatedBooking = await Booking.findById(booking._id);
    if (updatedBooking.paymentStatus !== 'paid') {
      throw new Error('Booking paymentStatus was not updated to paid');
    }
    process.stdout.write('Booking status mutation to paid: PASSED\n');

    const resIdempotent = await fetch(`${baseUrl}/verify?session_id=${mockSessionId}`, {
      headers: { Authorization: `Bearer ${custToken}` }
    });
    const idempData = await resIdempotent.json();
    if (!idempData.alreadyProcessed) {
      throw new Error('Expected alreadyProcessed flag on duplicate verify call');
    }
    const paymentCount = await Payment.countDocuments({ stripeSessionId: mockSessionId });
    if (paymentCount !== 1) {
      throw new Error(`Expected exactly 1 payment record, found ${paymentCount}`);
    }
    process.stdout.write('Payment verification idempotency: PASSED\n');

    const resMy = await fetch(`${baseUrl}/my`, {
      headers: { Authorization: `Bearer ${custToken}` }
    });
    const myData = await resMy.json();
    if (myData.count !== 1 || myData.payments[0].stripeSessionId !== mockSessionId) {
      throw new Error('Customer payment history retrieval failed');
    }
    process.stdout.write('Customer payment history retrieval: PASSED\n');

    await Payment.deleteOne({ stripeSessionId: mockSessionId });
    await Booking.deleteOne({ _id: booking._id });
    await Service.deleteOne({ _id: service._id });
    process.stdout.write('Payment test records cleaned up\n');

    server.close();
    await mongoose.disconnect();
    process.stdout.write('Payment verification & transaction logging: 100% PASSED\n');
    process.exit(0);
  } catch (err) {
    process.stderr.write(`Payment verify test error: ${err.message}\n`);
    if (server) server.close();
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    process.exit(1);
  }
};

run();
