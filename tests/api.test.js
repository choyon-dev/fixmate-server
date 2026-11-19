const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const authRoutes = require('../routes/authRoutes');
const serviceRoutes = require('../routes/serviceRoutes');
const bookingRoutes = require('../routes/bookingRoutes');
const paymentRoutes = require('../routes/paymentRoutes');
const adminRoutes = require('../routes/adminRoutes');
const userRoutes = require('../routes/userRoutes');

const Service = require('../models/Service');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.use('/api/auth', authRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/users', userRoutes);

const runSuite = async () => {
  let server;
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    server = app.listen(5017);
    const host = 'http://localhost:5017';

    process.stdout.write('====================================================\n');
    process.stdout.write('FIXMATE UNIFIED BACKEND INTEGRATION TEST SUITE\n');
    process.stdout.write('====================================================\n');

    const resAdminLogin = await fetch(`${host}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@fixmate.io', password: 'Admin@123456' })
    });
    if (resAdminLogin.status !== 200) throw new Error('Admin login failed');
    const adminCookie = resAdminLogin.headers.get('set-cookie')?.split(';')[0];
    const adminData = await resAdminLogin.json();
    if (adminData.user.role !== 'admin') throw new Error('Admin role mismatch');
    process.stdout.write('1. Admin Authentication & Role Check: PASSED\n');

    const resTechLogin = await fetch(`${host}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'tech.rahim@fixmate.io', password: 'Tech@123456' })
    });
    if (resTechLogin.status !== 200) throw new Error('Technician login failed');
    const techCookie = resTechLogin.headers.get('set-cookie')?.split(';')[0];
    const techData = await resTechLogin.json();
    if (techData.user.role !== 'technician') throw new Error('Technician role mismatch');
    process.stdout.write('2. Technician Authentication & Role Check: PASSED\n');

    const resCustLogin = await fetch(`${host}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'customer@fixmate.io', password: 'Cust@123456' })
    });
    if (resCustLogin.status !== 200) throw new Error('Customer login failed');
    const custCookie = resCustLogin.headers.get('set-cookie')?.split(';')[0];
    const custData = await resCustLogin.json();
    if (custData.user.role !== 'customer') throw new Error('Customer role mismatch');
    process.stdout.write('3. Customer Authentication & Role Check: PASSED\n');

    const resMe = await fetch(`${host}/api/auth/me`, {
      headers: { Cookie: custCookie }
    });
    if (resMe.status !== 200) throw new Error('Session retrieval failed');
    process.stdout.write('4. Authenticated Session /me Endpoint: PASSED\n');

    const resFeatured = await fetch(`${host}/api/services/featured`);
    const featuredData = await resFeatured.json();
    if (featuredData.count !== 6) throw new Error(`Expected 6 featured services, got ${featuredData.count}`);
    process.stdout.write('5. Featured Services (.limit(6)): PASSED\n');

    const resCategory = await fetch(`${host}/api/services?category=AC`);
    const catData = await resCategory.json();
    if (!catData.services.every((s) => s.category === 'AC')) throw new Error('Category filter returned non-AC items');
    process.stdout.write('6. Challenge 1 — Category Filtering: PASSED\n');

    const resMode = await fetch(`${host}/api/services?serviceMode=Shop%20Drop-off`);
    const modeData = await resMode.json();
    if (!modeData.services.every((s) => s.serviceMode === 'Shop Drop-off')) throw new Error('Service mode filter failed');
    process.stdout.write('7. Challenge 1 — Service Mode Filtering: PASSED\n');

    const resSort = await fetch(`${host}/api/services?sort=price_asc`);
    const sortData = await resSort.json();
    for (let i = 0; i < sortData.services.length - 1; i++) {
      if (sortData.services[i].basePrice > sortData.services[i + 1].basePrice) {
        throw new Error('Price ascending sorting failed');
      }
    }
    process.stdout.write('8. Challenge 1 — Server-Side Price Sorting: PASSED\n');

    const resSearch = await fetch(`${host}/api/services?search=OLED`);
    const searchData = await resSearch.json();
    if (searchData.count === 0) throw new Error('Search failed for term OLED');
    process.stdout.write('9. Challenge 1 — Server-Side Regex Search: PASSED\n');

    const electricalService = await Service.findOne({
      category: 'Electrical',
      technicianEmail: 'tech.rahim@fixmate.io'
    });
    if (!electricalService) throw new Error('Electrical test service not found');

    const resNewBooking = await fetch(`${host}/api/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: custCookie
      },
      body: JSON.stringify({
        serviceId: electricalService._id,
        customerPhone: '01611223344',
        address: 'House 14, Sector 7, Uttara, Dhaka',
        preferredDate: new Date(Date.now() + 86400000).toISOString(),
        problemDescription: 'The distribution box circuit breaker trips continuously whenever high loads are turned on.'
      })
    });
    if (resNewBooking.status !== 201) {
      const err = await resNewBooking.json();
      throw new Error(`Booking creation failed: ${JSON.stringify(err)}`);
    }
    const newBookingData = await resNewBooking.json();
    const testBookingId = newBookingData.booking._id;
    process.stdout.write('10. Repair Request Creation & Snapshot Data: PASSED\n');

    const resDuplicate = await fetch(`${host}/api/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: custCookie
      },
      body: JSON.stringify({
        serviceId: electricalService._id,
        customerPhone: '01611223344',
        address: 'House 14, Sector 7, Uttara, Dhaka',
        preferredDate: new Date(Date.now() + 86400000).toISOString(),
        problemDescription: 'Duplicate active booking attempt for the exact same active electrical service.'
      })
    });
    if (resDuplicate.status !== 409) throw new Error(`Expected 409 for duplicate request, got ${resDuplicate.status}`);
    process.stdout.write('11. Duplicate Active Booking Prevention Guard (409 Conflict): PASSED\n');

    const resCustOnTechRoute = await fetch(`${host}/api/services/${electricalService._id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: custCookie
      },
      body: JSON.stringify({ basePrice: 999 })
    });
    if (resCustOnTechRoute.status !== 403) throw new Error(`Expected 403 for customer on technician route, got ${resCustOnTechRoute.status}`);

    const resCustOnAdminRoute = await fetch(`${host}/api/admin/users`, {
      headers: { Cookie: custCookie }
    });
    if (resCustOnAdminRoute.status !== 403) throw new Error(`Expected 403 for customer on admin route, got ${resCustOnAdminRoute.status}`);

    const resNoToken = await fetch(`${host}/api/bookings/my`);
    if (resNoToken.status !== 401) throw new Error(`Expected 401 without auth token, got ${resNoToken.status}`);
    process.stdout.write('12. Challenge 2 — RBAC Middlewares (401/403 Security Guards): PASSED\n');

    const resAccept = await fetch(`${host}/api/bookings/${testBookingId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: techCookie
      },
      body: JSON.stringify({ status: 'accepted' })
    });
    if (resAccept.status !== 200) throw new Error(`Accept status failed: ${resAccept.status}`);

    const resCancelOnAccepted = await fetch(`${host}/api/bookings/${testBookingId}/cancel`, {
      method: 'PATCH',
      headers: { Cookie: custCookie }
    });
    if (resCancelOnAccepted.status !== 400) throw new Error('Customer cancel on accepted booking was not rejected');

    const resProgress = await fetch(`${host}/api/bookings/${testBookingId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: techCookie
      },
      body: JSON.stringify({ status: 'in-progress' })
    });
    if (resProgress.status !== 200) throw new Error('Transition to in-progress failed');

    const resCompMissingAmt = await fetch(`${host}/api/bookings/${testBookingId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: techCookie
      },
      body: JSON.stringify({ status: 'completed' })
    });
    if (resCompMissingAmt.status !== 400) throw new Error('Completion without finalAmount was not rejected');

    const resComplete = await fetch(`${host}/api/bookings/${testBookingId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: techCookie
      },
      body: JSON.stringify({ status: 'completed', finalAmount: 85 })
    });
    if (resComplete.status !== 200) throw new Error('Transition to completed failed');

    const resIllegalBacktrack = await fetch(`${host}/api/bookings/${testBookingId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: techCookie
      },
      body: JSON.stringify({ status: 'in-progress' })
    });
    if (resIllegalBacktrack.status !== 400) throw new Error('Illegal backtrack from completed was not rejected');
    process.stdout.write('13. Challenge 3 — Server-Enforced Job Status Pipeline: PASSED\n');

    const resCheckout = await fetch(`${host}/api/payments/create-checkout-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: custCookie
      },
      body: JSON.stringify({ bookingId: testBookingId })
    });
    if (resCheckout.status !== 200) throw new Error('Stripe checkout session creation failed');
    const checkoutData = await resCheckout.json();
    const testSessionId = checkoutData.sessionId;
    process.stdout.write('14. Stripe Checkout Session Generation: PASSED\n');

    const resVerify = await fetch(`${host}/api/payments/verify?session_id=${testSessionId}`, {
      headers: { Cookie: custCookie }
    });
    if (resVerify.status !== 200) throw new Error('Payment verification failed');
    const verifyData = await resVerify.json();
    if (verifyData.payment.amount !== 85) throw new Error('Payment recorded amount mismatch');

    const resVerifyIdemp = await fetch(`${host}/api/payments/verify?session_id=${testSessionId}`, {
      headers: { Cookie: custCookie }
    });
    const idempData = await resVerifyIdemp.json();
    if (!idempData.alreadyProcessed) throw new Error('Payment verification duplicate not caught');
    process.stdout.write('15. Challenge 4 — Payment Verification & Idempotency: PASSED\n');

    const resSubmitReview = await fetch(`${host}/api/bookings/${testBookingId}/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: custCookie
      },
      body: JSON.stringify({ rating: 5, comment: 'Excellent electrical diagnostic and quick fix.' })
    });
    if (resSubmitReview.status !== 200) throw new Error('Review submission failed');

    const resServiceReviews = await fetch(`${host}/api/services/${electricalService._id}/reviews`);
    if (resServiceReviews.status !== 200) throw new Error('Service reviews fetch failed');
    const srvRevData = await resServiceReviews.json();
    if (srvRevData.totalReviews < 1 || srvRevData.averageRating !== 5) {
      throw new Error('Service reviews calculation incorrect');
    }
    process.stdout.write('16. Customer Review Submission & Aggregate Ratings: PASSED\n');

    const resAdminStats = await fetch(`${host}/api/admin/stats`, {
      headers: { Cookie: adminCookie }
    });
    const statsData = await resAdminStats.json();
    if (statsData.stats.totalUsers < 4 || statsData.stats.totalRevenue <= 0) {
      throw new Error('Admin stats numbers incorrect');
    }

    const resSelfDemote = await fetch(`${host}/api/admin/users/${adminData.user.id}/role`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: adminCookie
      },
      body: JSON.stringify({ role: 'customer' })
    });
    if (resSelfDemote.status !== 400) throw new Error('Admin self-demotion was not blocked');
    process.stdout.write('17. Admin Analytics & Self-Demotion Safety: PASSED\n');

    const resProfile = await fetch(`${host}/api/users/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: custCookie
      },
      body: JSON.stringify({
        name: 'Fajle Rabbi Choyon',
        phone: '01611223344',
        area: 'Uttara Sector 7, Dhaka',
        role: 'admin',
        email: 'hacked@fixmate.io'
      })
    });
    const profData = await resProfile.json();
    if (profData.user.role === 'admin' || profData.user.email === 'hacked@fixmate.io') {
      throw new Error('Immutable profile fields were modified');
    }
    process.stdout.write('18. User Profile Protection & State Update: PASSED\n');

    await Payment.deleteOne({ stripeSessionId: testSessionId });
    await Booking.deleteOne({ _id: testBookingId });
    process.stdout.write('19. Test Clean Up: PASSED\n');

    process.stdout.write('====================================================\n');
    process.stdout.write('ALL 19 INTEGRATION TEST SUITES PASSED (100% SUCCESS)\n');
    process.stdout.write('====================================================\n');

    server.close();
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    process.stderr.write(`Integration test failed: ${err.message}\n`);
    if (server) server.close();
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    process.exit(1);
  }
};

runSuite();
