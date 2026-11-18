const dotenv = require('dotenv');
const mongoose = require('mongoose');
const express = require('express');
const cookieParser = require('cookie-parser');
const paymentRoutes = require('../routes/paymentRoutes');
const Service = require('../models/Service');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');

dotenv.config();

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/payments', paymentRoutes);

const run = async () => {
  let server;
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    process.stdout.write('Connected to MongoDB for webhook testing\n');

    server = app.listen(5010);
    const baseUrl = 'http://localhost:510/api/payments';
    const webhookUrl = 'http://localhost:5010/api/payments/webhook';

    const service = await Service.create({
      title: 'Laptop Motherboard Chip-Level Repair',
      category: 'Laptop & PC',
      description: 'Replace shorted MOSFETs and power IC',
      image: 'https://images.unsplash.com/laptop',
      basePrice: 90,
      estimatedDuration: '4 hrs',
      serviceMode: 'Shop Drop-off',
      serviceArea: 'Dhanmondi, Dhaka',
      technicianName: 'Tech Webhook',
      technicianEmail: 'tech.webhook@test.com',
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
      customerName: 'Webhook Cust',
      customerEmail: 'cust.webhook@test.com',
      customerPhone: '01799998888',
      address: 'Road 27, Dhanmondi',
      preferredDate: new Date(Date.now() + 86400000),
      problemDescription: 'Laptop does not power on and charging light blinks amber three times',
      status: 'completed',
      finalAmount: 135,
      paymentStatus: 'unpaid',
      statusHistory: [{ status: 'completed', changedAt: new Date(), changedBy: 'tech.webhook@test.com' }]
    });

    const mockSessionId = `cs_webhook_${Date.now()}_${booking._id}`;

    const webhookPayload = {
      id: `evt_${Date.now()}`,
      type: 'checkout.session.completed',
      data: {
        object: {
          id: mockSessionId,
          payment_status: 'paid',
          payment_intent: `pi_webhook_${Date.now()}`,
          currency: 'usd',
          metadata: {
            bookingId: booking._id.toString(),
            customerEmail: booking.customerEmail,
            technicianEmail: booking.technicianEmail,
            serviceTitle: booking.serviceTitle
          }
        }
      }
    };

    const resWebhook = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(webhookPayload)
    });
    if (resWebhook.status !== 200) {
      const err = await resWebhook.json();
      throw new Error(`Webhook call failed: ${JSON.stringify(err)}`);
    }
    process.stdout.write('Stripe webhook checkout.session.completed handling: PASSED\n');

    const createdPayment = await Payment.findOne({ stripeSessionId: mockSessionId });
    if (!createdPayment || createdPayment.amount !== 135) {
      throw new Error('Payment record not persisted via webhook');
    }
    const updatedBooking = await Booking.findById(booking._id);
    if (updatedBooking.paymentStatus !== 'paid') {
      throw new Error('Booking paymentStatus was not updated by webhook');
    }
    process.stdout.write('Webhook payment recording and booking update: PASSED\n');

    const resDuplicateWebhook = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(webhookPayload)
    });
    const dupData = await resDuplicateWebhook.json();
    if (!dupData.alreadyProcessed) {
      throw new Error('Expected alreadyProcessed flag on duplicate webhook invocation');
    }
    const paymentCount = await Payment.countDocuments({ stripeSessionId: mockSessionId });
    if (paymentCount !== 1) {
      throw new Error(`Duplicate payment record detected: expected 1, found ${paymentCount}`);
    }
    process.stdout.write('Challenge 4 Webhook idempotency (zero duplicate records): PASSED\n');

    await Payment.deleteOne({ stripeSessionId: mockSessionId });
    await Booking.deleteOne({ _id: booking._id });
    await Service.deleteOne({ _id: service._id });
    process.stdout.write('Webhook test records cleaned up\n');

    server.close();
    await mongoose.disconnect();
    process.stdout.write('Challenge 4 Stripe Webhook & Idempotency: 100% PASSED\n');
    process.exit(0);
  } catch (err) {
    process.stderr.write(`Webhook test error: ${err.message}\n`);
    if (server) server.close();
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    process.exit(1);
  }
};

run();
