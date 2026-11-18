const dotenv = require('dotenv');
const mongoose = require('mongoose');
const express = require('express');
const cookieParser = require('cookie-parser');
const paymentRoutes = require('../routes/paymentRoutes');
const Service = require('../models/Service');
const Booking = require('../models/Booking');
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
    process.stdout.write('Connected to MongoDB for payment session testing\n');

    server = app.listen(5008);
    const baseUrl = 'http://localhost:5008/api/payments';

    const custEmail = `cust.payment.${Date.now()}@fixmate.test`;
    const custToken = generateToken({
      id: 'cust_pay',
      email: custEmail,
      role: 'customer',
      name: 'Pay Cust'
    });

    const foreignCustToken = generateToken({
      id: 'cust_foreign',
      email: 'foreign.cust@fixmate.test',
      role: 'customer',
      name: 'Foreign Cust'
    });

    const service = await Service.create({
      title: 'Washing Machine Drum Alignment',
      category: 'Washing Machine',
      description: 'Align drum bearings and balance suspension rods',
      image: 'https://images.unsplash.com/washer',
      basePrice: 80,
      estimatedDuration: '2 hrs',
      serviceMode: 'Home Visit',
      serviceArea: 'Mirpur, Dhaka',
      technicianName: 'Tech Pay',
      technicianEmail: 'tech.pay@test.com',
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
      customerName: 'Pay Cust',
      customerEmail: custEmail,
      customerPhone: '01888888888',
      address: 'Mirpur 10, Dhaka',
      preferredDate: new Date(Date.now() + 86400000),
      problemDescription: 'Drum wobbles excessively and makes loud knocking during spin cycle',
      status: 'in-progress',
      finalAmount: 80,
      paymentStatus: 'unpaid',
      statusHistory: [{ status: 'in-progress', changedAt: new Date(), changedBy: 'tech.pay@test.com' }]
    });

    const resPremature = await fetch(`${baseUrl}/create-checkout-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`
      },
      body: JSON.stringify({ bookingId: booking._id })
    });
    if (resPremature.status !== 400) {
      throw new Error(`Expected 400 for in-progress booking checkout, got ${resPremature.status}`);
    }
    process.stdout.write('Payment gate on non-completed booking: PASSED\n');

    booking.status = 'completed';
    booking.finalAmount = 95;
    await booking.save();

    const resForeign = await fetch(`${baseUrl}/create-checkout-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${foreignCustToken}`
      },
      body: JSON.stringify({ bookingId: booking._id })
    });
    if (resForeign.status !== 403) {
      throw new Error(`Expected 403 when non-owner requests checkout, got ${resForeign.status}`);
    }
    process.stdout.write('Payment checkout ownership protection: PASSED\n');

    const resValid = await fetch(`${baseUrl}/create-checkout-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`
      },
      body: JSON.stringify({ bookingId: booking._id })
    });
    if (resValid.status !== 200) {
      const err = await resValid.json();
      throw new Error(`Checkout session failed: ${JSON.stringify(err)}`);
    }
    const sessionData = await resValid.json();
    if (!sessionData.url || !sessionData.sessionId) {
      throw new Error('Checkout session URL or ID missing');
    }
    process.stdout.write('Stripe checkout session generation: PASSED\n');

    await Booking.deleteOne({ _id: booking._id });
    await Service.deleteOne({ _id: service._id });
    process.stdout.write('Payment session test records cleaned up\n');

    server.close();
    await mongoose.disconnect();
    process.stdout.write('Stripe session creation verification: 100% PASSED\n');
    process.exit(0);
  } catch (err) {
    process.stderr.write(`Payment session test error: ${err.message}\n`);
    if (server) server.close();
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    process.exit(1);
  }
};

run();
