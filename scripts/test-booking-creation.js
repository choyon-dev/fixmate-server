const dotenv = require('dotenv');
const mongoose = require('mongoose');
const express = require('express');
const cookieParser = require('cookie-parser');
const bookingRoutes = require('../routes/bookingRoutes');
const Service = require('../models/Service');
const Booking = require('../models/Booking');
const { generateToken } = require('../utils/jwt');

dotenv.config();

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/bookings', bookingRoutes);

const run = async () => {
  let server;
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    process.stdout.write('Connected to MongoDB for booking creation testing\n');

    server = app.listen(5006);
    const baseUrl = 'http://localhost:5006/api/bookings';

    const testCustToken = generateToken({
      id: 'cust_booking_1',
      email: 'cust.booking@test.com',
      role: 'customer',
      name: 'Booking Customer'
    });

    const testService = await Service.create({
      title: 'Microwave Heating Element Replacement',
      category: 'Electrical',
      description: 'Replace heating magnetron and diode',
      image: 'https://images.unsplash.com/microwave',
      basePrice: 65,
      estimatedDuration: '1 hr',
      serviceMode: 'Home Visit',
      serviceArea: 'Uttara, Dhaka',
      technicianName: 'Tech Booking',
      technicianEmail: 'tech.booking@test.com',
      approvalStatus: 'approved',
      isAvailable: true
    });

    const resShortDesc = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${testCustToken}`
      },
      body: JSON.stringify({
        serviceId: testService._id,
        customerPhone: '01811111111',
        address: 'Sector 3, Uttara',
        preferredDate: new Date(Date.now() + 86400000).toISOString(),
        problemDescription: 'Not heating'
      })
    });
    if (resShortDesc.status !== 400) {
      throw new Error(`Expected 400 for short problem description, got ${resShortDesc.status}`);
    }
    process.stdout.write('Short problem description rejection: PASSED\n');

    const resCreate = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${testCustToken}`
      },
      body: JSON.stringify({
        serviceId: testService._id,
        customerPhone: '01811111111',
        address: 'Sector 3, Uttara',
        preferredDate: new Date(Date.now() + 86400000).toISOString(),
        problemDescription: 'The microwave turns on and spins but food does not heat at all'
      })
    });
    if (resCreate.status !== 201) {
      const err = await resCreate.json();
      throw new Error(`Booking creation failed: ${JSON.stringify(err)}`);
    }
    const createData = await resCreate.json();
    const bookingId = createData.booking._id;
    if (createData.booking.status !== 'requested' || createData.booking.paymentStatus !== 'unpaid') {
      throw new Error('Initial booking status or paymentStatus invalid');
    }
    process.stdout.write('Booking creation with snapshot data: PASSED\n');

    const resDuplicate = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${testCustToken}`
      },
      body: JSON.stringify({
        serviceId: testService._id,
        customerPhone: '01811111111',
        address: 'Sector 3, Uttara',
        preferredDate: new Date(Date.now() + 86400000).toISOString(),
        problemDescription: 'Another request for the exact same active microwave service'
      })
    });
    if (resDuplicate.status !== 409) {
      throw new Error(`Expected 409 for duplicate active booking, got ${resDuplicate.status}`);
    }
    process.stdout.write('Duplicate active booking rejection with 409: PASSED\n');

    const resMy = await fetch(`${baseUrl}/my`, {
      headers: { Authorization: `Bearer ${testCustToken}` }
    });
    const myData = await resMy.json();
    if (!myData.bookings.some((b) => b._id === bookingId)) {
      throw new Error('Created booking not found in /my endpoint');
    }
    process.stdout.write('Customer bookings retrieval: PASSED\n');

    await Booking.deleteOne({ _id: bookingId });
    await Service.deleteOne({ _id: testService._id });
    process.stdout.write('Test booking and service cleaned up successfully\n');

    server.close();
    await mongoose.disconnect();
    process.stdout.write('Booking creation & duplicate active request guard: 100% PASSED\n');
    process.exit(0);
  } catch (err) {
    process.stderr.write(`Booking test error: ${err.message}\n`);
    if (server) server.close();
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    process.exit(1);
  }
};

run();
