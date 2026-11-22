process.env.NODE_ENV = 'test';
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = require('../index');
const Service = require('../models/Service');
const Booking = require('../models/Booking');
const User = require('../models/User');
const Payment = require('../models/Payment');
const { SERVICE_CATEGORIES, SERVICE_CATEGORY_VALUES } = require('../constants/categories');
const { SERVICE_MODE_VALUES } = require('../constants/serviceModes');
const { SORT_OPTIONS, MAX_PAGE_SIZE, MAX_SEARCH_LENGTH, DURATION_OPTIONS, RATING_OPTIONS } = require('../constants/serviceQuery');
const { refreshServiceRating, parseDurationText } = require('../utils/serviceStats');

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
    if ('token' in adminData) throw new Error('The sign in response must not expose the token to page scripts');
    if (!/HttpOnly/i.test(resAdminLogin.headers.get('set-cookie') || '')) throw new Error('The session cookie must be HttpOnly');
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

    const resAnonymousMe = await fetch(`${host}/api/auth/me`);
    const anonymousMe = await resAnonymousMe.json();
    if (resAnonymousMe.status !== 200 || anonymousMe.user !== null) throw new Error('Signed out visitors must get an empty session, not an error');
    const resBadTokenMe = await fetch(`${host}/api/auth/me`, { headers: { Cookie: 'token=not-a-real-token' } });
    if (resBadTokenMe.status !== 401) throw new Error('An invalid session token must be rejected');
    const resMe = await fetch(`${host}/api/auth/me`, {
      headers: { Cookie: custCookie }
    });
    if (resMe.status !== 200) throw new Error('Session retrieval failed');
    process.stdout.write('4. Authenticated Session /me Endpoint: PASSED\n');

    const resFeatured = await fetch(`${host}/api/services/featured`);
    if (resFeatured.status !== 200) throw new Error('Featured services fetch failed');
    const featuredData = await resFeatured.json();
    if (!Array.isArray(featuredData.services) || featuredData.services.length === 0 || featuredData.services.length > 6) {
      throw new Error('Featured services length constraint violated');
    }
    process.stdout.write('5. Featured Services (.limit(6)): PASSED\n');

    const resCategoryFilter = await fetch(`${host}/api/services?category=Smartphone`);
    const catData = await resCategoryFilter.json();
    if (catData.services.some((s) => s.category !== 'Smartphone')) {
      throw new Error('Category filter leaked outside Smartphone');
    }
    process.stdout.write('6. Challenge 1 — Category Filtering: PASSED\n');

    const resModeFilter = await fetch(`${host}/api/services?serviceMode=Home%20Visit`);
    const modeData = await resModeFilter.json();
    if (modeData.services.some((s) => s.serviceMode !== 'Home Visit')) {
      throw new Error('ServiceMode filter leaked outside Home Visit');
    }
    process.stdout.write('7. Challenge 1 — Service Mode Filtering: PASSED\n');

    const resPriceSort = await fetch(`${host}/api/services?sort=price_asc&limit=5`);
    const sortData = await resPriceSort.json();
    for (let i = 0; i < sortData.services.length - 1; i++) {
      if (sortData.services[i].basePrice > sortData.services[i + 1].basePrice) {
        throw new Error('Services were not properly sorted in ascending price order');
      }
    }
    process.stdout.write('8. Challenge 1 — Server-Side Price Sorting: PASSED\n');

    const resSearch = await fetch(`${host}/api/services?search=screen`);
    const searchData = await resSearch.json();
    if (searchData.services.length === 0) throw new Error('Search did not match screen services');
    process.stdout.write('9. Challenge 1 — Server-Side Regex Search: PASSED\n');

    const targetService = featuredData.services[0];
    const testDate = new Date(Date.now() + 86400000 * 3).toISOString();
    const resCreateBooking = await fetch(`${host}/api/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: custCookie
      },
      body: JSON.stringify({
        serviceId: targetService._id,
        preferredDate: testDate,
        customerPhone: '01799887766',
        address: 'House 10, Road 4, Sector 11, Uttara, Dhaka',
        problemDescription: 'Automated test suite repair verification description with adequate characters.'
      })
    });
    if (resCreateBooking.status !== 201) throw new Error('Repair request creation failed');
    const createdBookingData = await resCreateBooking.json();
    const testBookingId = createdBookingData.booking._id;
    if (createdBookingData.booking.serviceTitle !== targetService.title) {
      throw new Error('Snapshot serviceTitle was not stored');
    }
    process.stdout.write('10. Repair Request Creation & Snapshot Data: PASSED\n');

    const resDuplicateBooking = await fetch(`${host}/api/bookings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: custCookie
      },
      body: JSON.stringify({
        serviceId: targetService._id,
        preferredDate: testDate,
        customerPhone: '01799887766',
        address: 'House 10, Road 4, Sector 11, Uttara, Dhaka',
        problemDescription: 'Second attempt with identical active service should be rejected.'
      })
    });
    if (resDuplicateBooking.status !== 409) {
      throw new Error('Duplicate active booking was not blocked with 409 Conflict');
    }
    process.stdout.write('11. Duplicate Active Booking Prevention Guard (409 Conflict): PASSED\n');

    const resUnauthorizedAdmin = await fetch(`${host}/api/admin/users`, {
      headers: { Cookie: custCookie }
    });
    if (resUnauthorizedAdmin.status !== 403) throw new Error('Customer was not blocked from admin routes');

    const resUnauthenticated = await fetch(`${host}/api/bookings/my`);
    if (resUnauthenticated.status !== 401) throw new Error('Unauthenticated request was not blocked with 401');
    process.stdout.write('12. Challenge 2 — RBAC Middlewares (401/403 Security Guards): PASSED\n');

    const resInvalidSkip = await fetch(`${host}/api/bookings/${testBookingId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: techCookie
      },
      body: JSON.stringify({ status: 'completed' })
    });
    if (resInvalidSkip.status !== 400) throw new Error('Skipping state machine was not blocked');

    const resAccept = await fetch(`${host}/api/bookings/${testBookingId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: techCookie
      },
      body: JSON.stringify({ status: 'accepted' })
    });
    if (resAccept.status !== 200) throw new Error('Accepting job failed');

    const resProgress = await fetch(`${host}/api/bookings/${testBookingId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: techCookie
      },
      body: JSON.stringify({ status: 'in-progress' })
    });
    if (resProgress.status !== 200) throw new Error('Setting job to in-progress failed');

    const resCompleteMissingAmount = await fetch(`${host}/api/bookings/${testBookingId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: techCookie
      },
      body: JSON.stringify({ status: 'completed' })
    });
    if (resCompleteMissingAmount.status !== 400) {
      throw new Error('Completing job without final amount was not blocked');
    }

    const resCompleteOverCap = await fetch(`${host}/api/bookings/${testBookingId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: techCookie
      },
      body: JSON.stringify({ status: 'completed', finalAmount: targetService.basePrice * 3 + 1 })
    });
    if (resCompleteOverCap.status !== 400) {
      throw new Error('A final amount above the allowed maximum was not blocked');
    }

    const resComplete = await fetch(`${host}/api/bookings/${testBookingId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: techCookie
      },
      body: JSON.stringify({ status: 'completed', finalAmount: Math.round(targetService.basePrice * 1.5) })
    });
    if (resComplete.status !== 200) throw new Error('Completing job failed');
    process.stdout.write('13. Challenge 3 — Server-Enforced Job Status Pipeline: PASSED\n');

    const resCheckoutSession = await fetch(`${host}/api/payments/create-checkout-session`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: custCookie
      },
      body: JSON.stringify({ bookingId: testBookingId })
    });
    if (resCheckoutSession.status !== 200) throw new Error('Checkout session generation failed');
    const sessionData = await resCheckoutSession.json();
    const testSessionId = sessionData.sessionId;
    process.stdout.write('14. Stripe Checkout Session Generation: PASSED\n');

    const resUnpaidVerify = await fetch(`${host}/api/payments/verify?session_id=${testSessionId}`, {
      headers: { Cookie: custCookie }
    });
    if (resUnpaidVerify.status !== 400) throw new Error('An unpaid Stripe session must not verify');

    const resForgedVerify = await fetch(`${host}/api/payments/verify?session_id=cs_mock_1_${testBookingId}`, {
      headers: { Cookie: custCookie }
    });
    if (resForgedVerify.status !== 400) throw new Error('A forged session id must not verify');

    const paidEvent = JSON.stringify({
      id: 'evt_test_fixmate',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: testSessionId,
          payment_status: 'paid',
          payment_intent: `pi_test_${testBookingId}`,
          currency: 'usd',
          metadata: { bookingId: String(testBookingId) }
        }
      }
    });
    const resUnsignedWebhook = await fetch(`${host}/api/payments/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: paidEvent
    });
    if (resUnsignedWebhook.status !== 400) throw new Error('An unsigned webhook must be rejected');

    const stripeSignature = require('stripe')(process.env.STRIPE_SECRET_KEY).webhooks.generateTestHeaderString({
      payload: paidEvent,
      secret: process.env.STRIPE_WEBHOOK_SECRET
    });
    const resSignedWebhook = await fetch(`${host}/api/payments/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Stripe-Signature': stripeSignature },
      body: paidEvent
    });
    if (resSignedWebhook.status !== 200) throw new Error('A signed webhook must be accepted');
    const paidBooking = await Booking.findById(testBookingId);
    if (paidBooking.paymentStatus !== 'paid') throw new Error('Payment status was not marked paid');

    const resVerifyIdempotent = await fetch(`${host}/api/payments/verify?session_id=${testSessionId}`, {
      headers: { Cookie: custCookie }
    });
    const idempotentData = await resVerifyIdempotent.json();
    if (!idempotentData.alreadyProcessed) throw new Error('Idempotent payment call was duplicated');
    process.stdout.write('15. Challenge 4 — Payment Verification & Idempotency: PASSED\n');

    const resReview = await fetch(`${host}/api/bookings/${testBookingId}/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: custCookie
      },
      body: JSON.stringify({
        rating: 5,
        comment: 'Surgical diagnostic execution, clean cable routing, and fully functional device.'
      })
    });
    if (resReview.status !== 200) throw new Error('Review submission failed');

    const resServiceDetail = await fetch(`${host}/api/services/${targetService._id}`);
    if (resServiceDetail.status !== 200) throw new Error('Service detail request failed');
    const serviceDetail = (await resServiceDetail.json()).service;
    const detailTechnician = serviceDetail.technician;
    if (!detailTechnician || !detailTechnician.name) throw new Error('Service detail is missing the technician profile');
    if (Object.keys(detailTechnician).sort().join(',') !== 'area,bio,completedJobs,image,name') {
      throw new Error('Service detail technician profile exposes unexpected fields');
    }
    const resMissingService = await fetch(`${host}/api/services/000000000000000000000000`);
    if (resMissingService.status !== 404) throw new Error('Missing service should return 404');
    const resServiceReviews = await fetch(`${host}/api/services/${targetService._id}/reviews`);
    const serviceReviewsData = await resServiceReviews.json();
    if (serviceReviewsData.totalReviews === 0 || serviceReviewsData.averageRating === 0) {
      throw new Error('Service average rating was not aggregated from reviews');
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
    const tempEmail = `temp.tech.${Date.now()}@fixmate.test`;
    const resTempRegister = await fetch(`${host}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Temp Technician', email: tempEmail, password: 'Temp@123456', role: 'technician' })
    });
    if (resTempRegister.status !== 201 && resTempRegister.status !== 200) throw new Error('Temporary technician registration failed');
    const tempCookie = resTempRegister.headers.get('set-cookie')?.split(';')[0];
    const tempUser = await User.findOne({ email: tempEmail });
    const resTempBefore = await fetch(`${host}/api/services/my`, { headers: { Cookie: tempCookie } });
    if (resTempBefore.status !== 200) throw new Error('Temporary technician could not reach technician routes');
    const resDemote = await fetch(`${host}/api/admin/users/${tempUser._id}/role`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ role: 'customer' })
    });
    if (resDemote.status !== 200) throw new Error('Admin could not change the temporary user role');
    const resTempAfter = await fetch(`${host}/api/services/my`, { headers: { Cookie: tempCookie } });
    if (resTempAfter.status !== 403) throw new Error('A demoted user kept technician access with an old token');
    await User.deleteOne({ _id: tempUser._id });
    const resTempDeleted = await fetch(`${host}/api/users/profile`, { headers: { Cookie: tempCookie } });
    if (resTempDeleted.status !== 401) throw new Error('A deleted user kept access with an old token');
    process.stdout.write('17. Admin Analytics, Self-Demotion Safety & Live Role Checks: PASSED\n');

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

    const resSecurity = await fetch(`${host}/api/health`);
    const xContentType = resSecurity.headers.get('x-content-type-options');
    if (xContentType !== 'nosniff') throw new Error('Helmet security headers missing');
    process.stdout.write('19. Security Hardening & Helmet HTTP Headers: PASSED\n');

    const healthData = await resSecurity.json();
    if (
      healthData.status !== 'healthy' ||
      healthData.database.status !== 'connected' ||
      typeof healthData.database.pingMs !== 'number' ||
      healthData.collections.users < 4 ||
      !healthData.memory ||
      !healthData.uptime
    ) {
      throw new Error('Deep health diagnostics response malformed');
    }
    process.stdout.write('20. Deep Health Diagnostics & MongoDB Latency Engine: PASSED\n');

    const resTechStats = await fetch(`${host}/api/users/technicians/${techData.user.id}/stats`);
    if (resTechStats.status !== 200) throw new Error('Technician performance stats failed');
    const techStatsData = await resTechStats.json();
    if (
      !techStatsData.success ||
      typeof techStatsData.stats.totalJobs !== 'number' ||
      typeof techStatsData.stats.averageRating !== 'number' ||
      !Array.isArray(techStatsData.stats.specializations)
    ) {
      throw new Error('Technician stats payload invalid');
    }
    process.stdout.write('21. Technician Performance & Portfolio Analytics: PASSED\n');

    const resInvoice = await fetch(`${host}/api/bookings/${testBookingId}/invoice`, {
      headers: { Cookie: custCookie }
    });
    if (resInvoice.status !== 200) throw new Error('Invoice download failed');
    const contentType = resInvoice.headers.get('content-type');
    if (!contentType || !contentType.includes('application/pdf')) throw new Error('Invoice content type mismatch');
    const pdfBuffer = await resInvoice.arrayBuffer();
    const pdfHeader = Buffer.from(pdfBuffer.slice(0, 5)).toString('utf-8');
    if (pdfHeader !== '%PDF-') throw new Error('Invalid PDF binary signature');
    process.stdout.write('22. Streaming PDF Invoice Generation & Verification: PASSED\n');

    const resPublicStats = await fetch(`${host}/api/stats/public`);
    if (resPublicStats.status !== 200) throw new Error('Public stats request failed');
    const publicStats = (await resPublicStats.json()).stats;
    const expectedServices = await Service.countDocuments({ approvalStatus: 'approved', isAvailable: true });
    if (publicStats.services !== expectedServices) throw new Error('Public stats service count mismatch');
    if (typeof publicStats.technicians !== 'number' || typeof publicStats.completedJobs !== 'number') {
      throw new Error('Public stats payload shape mismatch');
    }
    process.stdout.write('23. Public Platform Stats Endpoint: PASSED\n');

    const resCategories = await fetch(`${host}/api/services/categories`);
    if (resCategories.status !== 200) throw new Error('Public categories request failed');
    const { categories } = await resCategories.json();
    if (JSON.stringify(categories.map((c) => c.value)) !== JSON.stringify(SERVICE_CATEGORY_VALUES)) {
      throw new Error('Public categories do not match the service model enum');
    }
    if (!categories.every((c) => c.label && c.icon)) throw new Error('Public categories are missing labels or icons');
    for (const category of categories) {
      const liveQuery = { category: category.value, approvalStatus: 'approved', isAvailable: true };
      const expectedCount = await Service.countDocuments(liveQuery);
      if (category.serviceCount !== expectedCount) throw new Error(`Service count mismatch for ${category.value}`);
      const cheapest = await Service.findOne(liveQuery).sort({ basePrice: 1 });
      const expectedPrice = cheapest ? cheapest.basePrice : null;
      if (category.startingPrice !== expectedPrice) throw new Error(`Starting price mismatch for ${category.value}`);
    }
    process.stdout.write('24. Public Service Categories Endpoint: PASSED\n');

    const resAdminCategoriesGuest = await fetch(`${host}/api/admin/categories`);
    if (resAdminCategoriesGuest.status !== 401) throw new Error('Admin categories should reject guests');
    const resAdminCategoriesCustomer = await fetch(`${host}/api/admin/categories`, { headers: { Cookie: custCookie } });
    if (resAdminCategoriesCustomer.status !== 403) throw new Error('Admin categories should reject customers');
    const resAdminCategories = await fetch(`${host}/api/admin/categories`, { headers: { Cookie: adminCookie } });
    if (resAdminCategories.status !== 200) throw new Error('Admin categories request failed');
    const adminCategories = (await resAdminCategories.json()).categories;
    const totalServices = adminCategories.reduce((sum, c) => sum + c.services.total, 0);
    if (totalServices !== (await Service.countDocuments({ category: { $in: SERVICE_CATEGORY_VALUES } }))) {
      throw new Error('Admin category service totals mismatch');
    }
    const resAdminServicesByCategory = await fetch(`${host}/api/admin/services?category=AC`, { headers: { Cookie: adminCookie } });
    const adminServicesByCategory = (await resAdminServicesByCategory.json()).services;
    if (!adminServicesByCategory.length || !adminServicesByCategory.every((s) => s.category === 'AC')) {
      throw new Error('Admin services category filter failed');
    }
    process.stdout.write('25. Admin Category Statistics & Filter: PASSED\n');

    const resSpecialSearch = await fetch(`${host}/api/services?search=${encodeURIComponent('(screen[')}`);
    if (resSpecialSearch.status !== 200) throw new Error('Search with special characters must not fail');
    const resHugeLimit = await fetch(`${host}/api/services?limit=100000`);
    const hugeLimit = await resHugeLimit.json();
    if (hugeLimit.appliedFilters.limit !== MAX_PAGE_SIZE) throw new Error('Page size must be capped');
    const resUnknownFilters = await fetch(`${host}/api/services?category=Toaster&serviceMode=Teleport&sort=random`);
    const unknownFilters = await resUnknownFilters.json();
    const approvedCount = await Service.countDocuments({ approvalStatus: 'approved', isAvailable: true });
    if (unknownFilters.appliedFilters.category !== null || unknownFilters.appliedFilters.serviceMode !== null) {
      throw new Error('Unknown filter values must be ignored');
    }
    if (unknownFilters.appliedFilters.sort !== 'newest' || unknownFilters.total !== approvedCount) {
      throw new Error('Unknown sort must fall back to the default');
    }
    const resPriceAscending = await fetch(`${host}/api/services?sort=price_asc&limit=${MAX_PAGE_SIZE}`);
    const priceSorted = (await resPriceAscending.json()).services.map((item) => item.basePrice);
    if (priceSorted.some((price, index) => index > 0 && price < priceSorted[index - 1])) {
      throw new Error('Price sort order is wrong');
    }
    const resFilterOptions = await fetch(`${host}/api/services/filters`);
    if (resFilterOptions.status !== 200) throw new Error('Filter options request failed');
    const filterOptions = await resFilterOptions.json();
    if (JSON.stringify(filterOptions.categories.map((c) => c.value)) !== JSON.stringify(SERVICE_CATEGORY_VALUES)) {
      throw new Error('Filter categories do not match the constants');
    }
    if (JSON.stringify(filterOptions.serviceModes.map((m) => m.value)) !== JSON.stringify(SERVICE_MODE_VALUES)) {
      throw new Error('Filter service modes do not match the constants');
    }
    if (JSON.stringify(filterOptions.sortOptions.map((o) => o.value)) !== JSON.stringify(SORT_OPTIONS.map((o) => o.value))) {
      throw new Error('Filter sort options do not match the constants');
    }
    const modeTotal = filterOptions.serviceModes.reduce((sum, mode) => sum + mode.serviceCount, 0);
    if (modeTotal !== approvedCount) throw new Error('Filter mode counts do not add up');
    if (filterOptions.maxSearchLength !== MAX_SEARCH_LENGTH || filterOptions.pageSize < 1) {
      throw new Error('Filter options must include query limits');
    }
    process.stdout.write('26. Service Search Hardening & Filter Options: PASSED\n');

    const liveFilter = { approvalStatus: 'approved', isAvailable: true };
    const reviewedService = await Service.findById(targetService._id).lean();
    if (reviewedService.reviewCount < 1 || reviewedService.averageRating < 1) {
      throw new Error('Submitting a review must refresh the stored service rating');
    }
    if (parseDurationText('2-3 hours').durationMaxHours !== 3 || parseDurationText('1 day').durationMaxHours !== 24) {
      throw new Error('Duration text parsing is wrong');
    }
    const resPriceRange = await fetch(`${host}/api/services?minPrice=80&maxPrice=40&limit=${MAX_PAGE_SIZE}`);
    const priceRange = await resPriceRange.json();
    if (priceRange.appliedFilters.minPrice !== 40 || priceRange.appliedFilters.maxPrice !== 80) {
      throw new Error('Reversed price range must be swapped');
    }
    if (priceRange.services.some((item) => item.basePrice < 40 || item.basePrice > 80)) {
      throw new Error('Price range filter returned services outside the range');
    }
    if (priceRange.total !== (await Service.countDocuments({ ...liveFilter, basePrice: { $gte: 40, $lte: 80 } }))) {
      throw new Error('Price range count mismatch');
    }
    const knownAreas = await Service.distinct('serviceArea', liveFilter);
    const areaQuery = knownAreas.map((area) => `area=${encodeURIComponent(area)}`).join('&');
    const resAreas = await fetch(`${host}/api/services?${areaQuery}&area=Atlantis&limit=${MAX_PAGE_SIZE}`);
    const areaResult = await resAreas.json();
    if (areaResult.appliedFilters.areas.includes('Atlantis') || areaResult.appliedFilters.areas.length !== knownAreas.length) {
      throw new Error('Area filter must keep known areas and ignore unknown ones');
    }
    for (const option of DURATION_OPTIONS) {
      const resDuration = await fetch(`${host}/api/services?duration=${option.value}&limit=${MAX_PAGE_SIZE}`);
      const durationResult = await resDuration.json();
      const expected = await Service.countDocuments({ ...liveFilter, durationMaxHours: option.mongo });
      if (durationResult.total !== expected) throw new Error(`Duration filter ${option.value} count mismatch`);
    }
    for (const option of RATING_OPTIONS) {
      const resRating = await fetch(`${host}/api/services?minRating=${option.value}&limit=${MAX_PAGE_SIZE}`);
      const ratingResult = await resRating.json();
      if (ratingResult.services.some((item) => item.reviewCount < 1 || item.averageRating < option.min)) {
        throw new Error(`Rating filter ${option.value} returned a lower rated service`);
      }
    }
    const filterData = await (await fetch(`${host}/api/services/filters`)).json();
    const liveServices = await Service.find(liveFilter).select('basePrice').lean();
    const prices = liveServices.map((item) => item.basePrice);
    if (filterData.priceRange.min !== Math.min(...prices) || filterData.priceRange.max !== Math.max(...prices)) {
      throw new Error('Price range bounds mismatch');
    }
    if (filterData.areas.length !== knownAreas.length || filterData.areas.some((area) => !area.label || area.label.includes(','))) {
      throw new Error('Area options mismatch');
    }
    if (filterData.durations.reduce((sum, option) => sum + option.serviceCount, 0) !== liveServices.length) {
      throw new Error('Duration option counts must cover every service');
    }
    process.stdout.write('27. Price, Area, Duration & Rating Filters: PASSED\n');

    const newServiceBody = {
      title: 'Test Compressor Check',
      category: 'AC',
      serviceMode: 'Home Visit',
      basePrice: 30,
      estimatedDuration: '1 hour',
      description: 'A short compressor health check used only by the integration tests.'
    };
    const resBlobImage = await fetch(`${host}/api/services`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: techCookie },
      body: JSON.stringify({ ...newServiceBody, image: 'blob:http://localhost:3000/abc' })
    });
    if (resBlobImage.status !== 400) throw new Error('A blob image link must be rejected');
    const resDefaults = await fetch(`${host}/api/services`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: techCookie },
      body: JSON.stringify(newServiceBody)
    });
    if (resDefaults.status !== 201) throw new Error(`Creating a service without image and area failed: ${resDefaults.status}`);
    const createdService = (await resDefaults.json()).service;
    const acCategory = SERVICE_CATEGORIES.find((category) => category.value === 'AC');
    if (createdService.image !== acCategory.defaultImage) throw new Error('The category default image was not applied');
    if (!createdService.serviceArea) throw new Error('The technician profile area was not applied');
    if (createdService.approvalStatus !== 'pending') throw new Error('New services must wait for approval');
    await Service.deleteOne({ _id: createdService._id });
    process.stdout.write('28. Service Creation Defaults & Image Validation: PASSED\n');

    await Payment.deleteOne({ stripeSessionId: testSessionId });
    await Booking.deleteOne({ _id: testBookingId });
    await refreshServiceRating(targetService._id);
    process.stdout.write('29. Test Clean Up: PASSED\n');

    process.stdout.write('====================================================\n');
    process.stdout.write('ALL 29 INTEGRATION TEST SUITES PASSED (100% SUCCESS)\n');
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
