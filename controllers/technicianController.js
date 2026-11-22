const User = require('../models/User');
const Service = require('../models/Service');
const Booking = require('../models/Booking');
const { PUBLIC_SERVICE_FILTER } = require('../utils/serviceQuery');
const { findArea } = require('../constants/areas');
const { describeAvailability } = require('../constants/availability');
const { findCategory } = require('../utils/categoryStore');
const { attachTechnicians, isVerified, shortCustomerName, medianResponseHours } = require('../utils/technicians');

const FIRST_REVIEW_PAGE = 5;
const REVIEW_PAGE_SIZE = 10;

const publicAreas = (values) => (values || []).map((value) => findArea(value)).filter(Boolean);

const findPublicTechnician = (slug) =>
  User.findOne({ slug: String(slug || '').toLowerCase(), role: 'technician' })
    .select('name slug image bio serviceAreas availability verification ratingAverage ratingCount createdAt email')
    .lean();

const reviewFilter = (technicianEmail, stars) => ({
  technicianEmail,
  paymentStatus: 'paid',
  'review.rating': stars ? { $gte: stars - 0.5, $lt: stars + 0.5 } : { $exists: true, $ne: null }
});

const toPublicReview = (booking, slugById) => ({
  customerName: shortCustomerName(booking.customerName),
  rating: booking.review.rating,
  comment: booking.review.comment || '',
  serviceTitle: booking.serviceTitle,
  serviceSlug: slugById.get(String(booking.serviceId)) || null,
  createdAt: booking.review.createdAt || booking.createdAt
});

const ACCEPTED_STATUSES = ['accepted', 'in-progress', 'completed'];

const transparencyStats = (bookings, technicianEmail) => {
  const accepted = bookings.filter((booking) => ACCEPTED_STATUSES.includes(booking.status)).length;
  const rejected = bookings.filter((booking) => booking.status === 'rejected').length;
  const completed = bookings.filter((booking) => booking.status === 'completed').length;
  const activeJobs = bookings.filter((booking) => booking.status === 'accepted' || booking.status === 'in-progress').length;
  const customerJobs = new Map();
  bookings
    .filter((booking) => booking.status === 'completed')
    .forEach((booking) => customerJobs.set(booking.customerEmail, (customerJobs.get(booking.customerEmail) || 0) + 1));
  const repeatCustomers = [...customerJobs.values()].filter((count) => count > 1).length;
  const ownChanges = bookings.flatMap((booking) => (booking.statusHistory || []).filter((entry) => entry.changedBy === technicianEmail));
  const lastActiveAt = ownChanges.length ? new Date(Math.max(...ownChanges.map((entry) => new Date(entry.changedAt).getTime()))) : null;
  return {
    completedJobs: completed,
    activeJobs,
    acceptanceRate: accepted + rejected > 0 ? Math.round((accepted / (accepted + rejected)) * 100) : null,
    decidedRequests: accepted + rejected,
    repeatCustomers,
    lastActiveAt
  };
};

const getTechnicians = async (req, res) => {
  try {
    const activeEmails = await Service.distinct('technicianEmail', PUBLIC_SERVICE_FILTER);
    const technicians = await User.find({ role: 'technician', email: { $in: activeEmails }, slug: { $exists: true, $ne: null } })
      .select('name slug image serviceAreas verification ratingAverage ratingCount updatedAt')
      .sort({ ratingAverage: -1, name: 1 })
      .lean();

    res.set('Cache-Control', 'public, max-age=300');
    return res.status(200).json({
      success: true,
      technicians: technicians.map((technician) => ({
        slug: technician.slug,
        name: technician.name,
        image: technician.image || '',
        areas: publicAreas(technician.serviceAreas),
        verified: isVerified(technician),
        averageRating: technician.ratingAverage || 0,
        reviewCount: technician.ratingCount || 0,
        updatedAt: technician.updatedAt
      }))
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load technicians' });
  }
};

const getTechnicianBySlug = async (req, res) => {
  try {
    const technician = await findPublicTechnician(req.params.slug);
    if (!technician) {
      return res.status(404).json({ error: 'Technician not found' });
    }

    const [services, bookings, reviewed, reviewTotal] = await Promise.all([
      Service.find({ ...PUBLIC_SERVICE_FILTER, technicianEmail: technician.email }).sort({ createdAt: -1 }).lean(),
      Booking.find({ technicianEmail: technician.email }).select('status statusHistory createdAt customerEmail review paymentStatus').lean(),
      Booking.find(reviewFilter(technician.email))
        .select('customerName review serviceTitle serviceId createdAt')
        .sort({ 'review.createdAt': -1 })
        .limit(FIRST_REVIEW_PAGE)
        .lean(),
      Booking.countDocuments(reviewFilter(technician.email))
    ]);

    const paidReviews = bookings.filter((booking) => booking.paymentStatus === 'paid' && booking.review && typeof booking.review.rating === 'number');
    const ratingBreakdown = [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: paidReviews.filter((booking) => Math.round(booking.review.rating) === stars).length
    }));
    const slugById = new Map(services.map((service) => [String(service._id), service.slug]));
    const categories = [...new Set(services.map((service) => service.category))]
      .map((value) => findCategory(value))
      .filter(Boolean)
      .map(({ value, slug: categorySlug, label, icon }) => ({ value, slug: categorySlug, label, icon }));
    const prices = services.map((service) => service.basePrice);

    return res.status(200).json({
      success: true,
      technician: {
        slug: technician.slug,
        name: technician.name,
        image: technician.image || '',
        bio: technician.bio || '',
        areas: publicAreas(technician.serviceAreas),
        memberSince: technician.createdAt,
        verified: isVerified(technician),
        verifiedAt: isVerified(technician) ? technician.verification.verifiedAt : null,
        availability: describeAvailability(technician.availability),
        categories,
        stats: {
          ...transparencyStats(bookings, technician.email),
          averageRating: technician.ratingAverage || 0,
          reviewCount: technician.ratingCount || 0,
          ratingBreakdown,
          responseHours: medianResponseHours(bookings),
          activeServices: services.length,
          priceRange: prices.length ? { min: Math.min(...prices), max: Math.max(...prices) } : null
        }
      },
      services: await attachTechnicians(services),
      reviews: reviewed.map((booking) => toPublicReview(booking, slugById)),
      reviewTotal
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load technician' });
  }
};

const getTechnicianReviews = async (req, res) => {
  try {
    const technician = await findPublicTechnician(req.params.slug);
    if (!technician) return res.status(404).json({ error: 'Technician not found' });
    const stars = [1, 2, 3, 4, 5].includes(Number(req.query.stars)) ? Number(req.query.stars) : null;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const filter = reviewFilter(technician.email, stars);
    const [total, bookings, services] = await Promise.all([
      Booking.countDocuments(filter),
      Booking.find(filter)
        .select('customerName review serviceTitle serviceId createdAt')
        .sort({ 'review.createdAt': -1 })
        .skip((page - 1) * REVIEW_PAGE_SIZE)
        .limit(REVIEW_PAGE_SIZE)
        .lean(),
      Service.find({ technicianEmail: technician.email }).select('slug').lean()
    ]);
    const slugById = new Map(services.map((service) => [String(service._id), service.slug]));
    return res.status(200).json({
      success: true,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / REVIEW_PAGE_SIZE)),
      stars,
      reviews: bookings.map((booking) => toPublicReview(booking, slugById))
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load reviews' });
  }
};

module.exports = { getTechnicians, getTechnicianBySlug, getTechnicianReviews };
