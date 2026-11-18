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
    process.stdout.write('Connected to MongoDB for pipeline testing\n');

    server = app.listen(5007);
    const baseUrl = 'http://localhost:5007/api/bookings';

    const techEmail = `tech.pipeline.${Date.now()}@fixmate.test`;
    const custEmail = `cust.pipeline.${Date.now()}@fixmate.test`;

    const techToken = generateToken({
      id: 'tech_pipe',
      email: techEmail,
      role: 'technician',
      name: 'Pipe Tech'
    });

    const custToken = generateToken({
      id: 'cust_pipe',
      email: custEmail,
      role: 'customer',
      name: 'Pipe Cust'
    });

    const service = await Service.create({
      title: 'Refrigerator Compressor Replacement',
      category: 'Refrigerator',
      description: 'Full compressor swap and gas charge',
      image: 'https://images.unsplash.com/fridge',
      basePrice: 100,
      estimatedDuration: '3 hrs',
      serviceMode: 'Home Visit',
      serviceArea: 'Dhanmondi',
      technicianName: 'Pipe Tech',
      technicianEmail: techEmail,
      approvalStatus: 'approved',
      isAvailable: true
    });

    const booking1 = await Booking.create({
      serviceId: service._id,
      serviceTitle: service.title,
      serviceImage: service.image,
      category: service.category,
      basePrice: service.basePrice,
      technicianName: service.technicianName,
      technicianEmail: service.technicianEmail,
      customerName: 'Pipe Cust',
      customerEmail: custEmail,
      customerPhone: '01900000000',
      address: 'Road 5, Dhanmondi',
      preferredDate: new Date(Date.now() + 86400000),
      problemDescription: 'The compressor clicks repeatedly but fails to start running',
      status: 'requested',
      finalAmount: 100,
      paymentStatus: 'unpaid',
      statusHistory: [{ status: 'requested', changedAt: new Date(), changedBy: custEmail }]
    });

    const resCancel = await fetch(`${baseUrl}/${booking1._id}/cancel`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${custToken}` }
    });
    if (resCancel.status !== 200) {
      throw new Error(`Customer cancellation failed: ${resCancel.status}`);
    }
    const cancelData = await resCancel.json();
    if (cancelData.booking.status !== 'cancelled') {
      throw new Error('Booking status is not cancelled');
    }
    process.stdout.write('Customer cancellation on requested booking: PASSED\n');

    const booking2 = await Booking.create({
      serviceId: service._id,
      serviceTitle: service.title,
      serviceImage: service.image,
      category: service.category,
      basePrice: service.basePrice,
      technicianName: service.technicianName,
      technicianEmail: service.technicianEmail,
      customerName: 'Pipe Cust',
      customerEmail: custEmail,
      customerPhone: '01900000000',
      address: 'Road 5, Dhanmondi',
      preferredDate: new Date(Date.now() + 86400000),
      problemDescription: 'Cooling coils are freezing over completely within one hour',
      status: 'requested',
      finalAmount: 100,
      paymentStatus: 'unpaid',
      statusHistory: [{ status: 'requested', changedAt: new Date(), changedBy: custEmail }]
    });

    const resIllegalSkip = await fetch(`${baseUrl}/${booking2._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${techToken}`
      },
      body: JSON.stringify({ status: 'completed', finalAmount: 100 })
    });
    if (resIllegalSkip.status !== 400) {
      throw new Error(`Expected 400 on illegal transition requested -> completed, got ${resIllegalSkip.status}`);
    }
    process.stdout.write('Illegal jump requested -> completed rejected: PASSED\n');

    const resAccept = await fetch(`${baseUrl}/${booking2._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${techToken}`
      },
      body: JSON.stringify({ status: 'accepted' })
    });
    if (resAccept.status !== 200) {
      throw new Error(`Accept status failed: ${resAccept.status}`);
    }
    process.stdout.write('Technician transition requested -> accepted: PASSED\n');

    const resCancelAccepted = await fetch(`${baseUrl}/${booking2._id}/cancel`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${custToken}` }
    });
    if (resCancelAccepted.status !== 400) {
      throw new Error(`Expected 400 when cancelling accepted booking, got ${resCancelAccepted.status}`);
    }
    process.stdout.write('Customer cancel blocked on accepted status: PASSED\n');

    const resStartWork = await fetch(`${baseUrl}/${booking2._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${techToken}`
      },
      body: JSON.stringify({ status: 'in-progress' })
    });
    if (resStartWork.status !== 200) {
      throw new Error(`Start work failed: ${resStartWork.status}`);
    }
    process.stdout.write('Technician transition accepted -> in-progress: PASSED\n');

    const resCompNoAmt = await fetch(`${baseUrl}/${booking2._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${techToken}`
      },
      body: JSON.stringify({ status: 'completed' })
    });
    if (resCompNoAmt.status !== 400) {
      throw new Error(`Expected 400 when completing without finalAmount, got ${resCompNoAmt.status}`);
    }
    process.stdout.write('Completion without finalAmount rejected: PASSED\n');

    const resComplete = await fetch(`${baseUrl}/${booking2._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${techToken}`
      },
      body: JSON.stringify({ status: 'completed', finalAmount: 115 })
    });
    if (resComplete.status !== 200) {
      throw new Error(`Completion failed: ${resComplete.status}`);
    }
    const compData = await resComplete.json();
    if (compData.booking.finalAmount !== 115 || compData.booking.status !== 'completed') {
      throw new Error('Completion status or finalAmount mismatch');
    }
    process.stdout.write('Technician transition in-progress -> completed with finalAmount: PASSED\n');

    const resIllegalBacktrack = await fetch(`${baseUrl}/${booking2._id}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${techToken}`
      },
      body: JSON.stringify({ status: 'in-progress' })
    });
    if (resIllegalBacktrack.status !== 400) {
      throw new Error(`Expected 400 on backtrack from completed, got ${resIllegalBacktrack.status}`);
    }
    process.stdout.write('Illegal backtrack from completed rejected: PASSED\n');

    await Booking.deleteMany({ _id: { $in: [booking1._id, booking2._id] } });
    await Service.deleteOne({ _id: service._id });
    process.stdout.write('Pipeline test records cleaned up successfully\n');

    server.close();
    await mongoose.disconnect();
    process.stdout.write('Challenge 3 Pipeline State Machine: 100% PASSED\n');
    process.exit(0);
  } catch (err) {
    process.stderr.write(`Pipeline test error: ${err.message}\n`);
    if (server) server.close();
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    process.exit(1);
  }
};

run();
