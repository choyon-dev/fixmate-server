const dotenv = require('dotenv');
const mongoose = require('mongoose');
const express = require('express');
const cookieParser = require('cookie-parser');
const bookingRoutes = require('../routes/bookingRoutes');
const serviceRoutes = require('../routes/serviceRoutes');
const Service = require('../models/Service');
const Booking = require('../models/Booking');
const { generateToken } = require('../utils/jwt');

dotenv.config();

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/bookings', bookingRoutes);
app.use('/api/services', serviceRoutes);

const run = async () => {
  let server;
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    process.stdout.write('Connected to MongoDB for reviews testing\n');

    server = app.listen(5015);
    const host = 'http://localhost:5015';

    const custEmail = `cust.review.${Date.now()}@fixmate.test`;
    const custToken = generateToken({
      id: 'cust_review_id',
      email: custEmail,
      role: 'customer',
      name: 'Review Cust'
    });

    const foreignToken = generateToken({
      id: 'foreign_id',
      email: 'foreign@test.com',
      role: 'customer',
      name: 'Foreign'
    });

    const service = await Service.create({
      title: 'Microwave Fuse Diagnostic',
      category: 'Electrical',
      description: 'Replace thermal fuse',
      image: 'https://images.unsplash.com/fuse',
      basePrice: 45,
      estimatedDuration: '1 hr',
      serviceMode: 'Home Visit',
      serviceArea: 'Dhanmondi',
      technicianName: 'Tech Reviews',
      technicianEmail: 'tech.reviews@test.com',
      approvalStatus: 'approved',
      isAvailable: true
    });

    const unpaidBooking = await Booking.create({
      serviceId: service._id,
      serviceTitle: service.title,
      serviceImage: service.image,
      category: service.category,
      basePrice: service.basePrice,
      technicianName: service.technicianName,
      technicianEmail: service.technicianEmail,
      customerName: 'Review Cust',
      customerEmail: custEmail,
      customerPhone: '01800000000',
      address: 'Dhanmondi 27',
      preferredDate: new Date(),
      problemDescription: 'Microwave does not power on after power outage twenty chars',
      status: 'completed',
      finalAmount: 45,
      paymentStatus: 'unpaid'
    });

    const resUnpaidReview = await fetch(`${host}/api/bookings/${unpaidBooking._id}/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`
      },
      body: JSON.stringify({ rating: 5, comment: 'Great job!' })
    });
    if (resUnpaidReview.status !== 400) {
      throw new Error(`Expected 400 when reviewing unpaid booking, got ${resUnpaidReview.status}`);
    }
    process.stdout.write('Review on unpaid booking blocked: PASSED\n');

    unpaidBooking.paymentStatus = 'paid';
    await unpaidBooking.save();

    const resBadRating = await fetch(`${host}/api/bookings/${unpaidBooking._id}/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`
      },
      body: JSON.stringify({ rating: 6, comment: 'Invalid rating number' })
    });
    if (resBadRating.status !== 400) {
      throw new Error(`Expected 400 for rating > 5, got ${resBadRating.status}`);
    }
    process.stdout.write('Invalid rating range blocked: PASSED\n');

    const resForeign = await fetch(`${host}/api/bookings/${unpaidBooking._id}/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${foreignToken}`
      },
      body: JSON.stringify({ rating: 5, comment: 'Hacked review' })
    });
    if (resForeign.status !== 403) {
      throw new Error(`Expected 403 when foreign customer reviews booking, got ${resForeign.status}`);
    }
    process.stdout.write('Foreign customer review blocked: PASSED\n');

    const resValidReview = await fetch(`${host}/api/bookings/${unpaidBooking._id}/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`
      },
      body: JSON.stringify({ rating: 5, comment: 'Prompt diagnostic and fixed within an hour!' })
    });
    if (resValidReview.status !== 200) {
      const err = await resValidReview.json();
      throw new Error(`Review submission failed: ${JSON.stringify(err)}`);
    }
    process.stdout.write('Customer review submission: PASSED\n');

    const resReviews = await fetch(`${host}/api/services/${service._id}/reviews`);
    if (resReviews.status !== 200) throw new Error('Service reviews fetch failed');
    const revData = await resReviews.json();
    if (revData.totalReviews !== 1 || revData.averageRating !== 5) {
      throw new Error(`Service reviews stats mismatch: totalReviews=${revData.totalReviews}, avg=${revData.averageRating}`);
    }
    process.stdout.write('Service reviews aggregation & average rating: PASSED\n');

    const resServiceDetails = await fetch(`${host}/api/services/${service._id}`);
    const detailsData = await resServiceDetails.json();
    if (detailsData.service.averageRating !== 5 || detailsData.service.reviewCount !== 1) {
      throw new Error('Service details rating stats enrichment failed');
    }
    process.stdout.write('Service details stats enrichment: PASSED\n');

    await Booking.deleteOne({ _id: unpaidBooking._id });
    await Service.deleteOne({ _id: service._id });
    process.stdout.write('Review test records cleaned up\n');

    server.close();
    await mongoose.disconnect();
    process.stdout.write('Review & Rating system verification: 100% PASSED\n');
    process.exit(0);
  } catch (err) {
    process.stderr.write(`Reviews test error: ${err.message}\n`);
    if (server) server.close();
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    process.exit(1);
  }
};

run();
