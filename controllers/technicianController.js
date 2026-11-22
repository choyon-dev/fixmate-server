const User = require('../models/User');
const Service = require('../models/Service');
const Booking = require('../models/Booking');
const { PUBLIC_SERVICE_FILTER } = require('../utils/serviceQuery');
const { findArea } = require('../constants/areas');
const { findCategory } = require('../constants/categories');
const { attachTechnicians, isVerified, shortCustomerName, medianResponseHours } = require('../utils/technicians');

const REVIEW_LIMIT = 10;

const publicAreas = (values) => (values || []).map((value) => findArea(value)).filter(Boolean);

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
    const slug = String(req.params.slug || '').toLowerCase();
    const technician = await User.findOne({ slug, role: 'technician' })
      .select('name slug image bio serviceAreas verification ratingAverage ratingCount createdAt email')
      .lean();
    if (!technician) {
      return res.status(404).json({ error: 'Technician not found' });
    }

    const [services, bookings] = await Promise.all([
      Service.find({ ...PUBLIC_SERVICE_FILTER, technicianEmail: technician.email }).sort({ createdAt: -1 }).lean(),
      Booking.find({ technicianEmail: technician.email })
        .select('status paymentStatus statusHistory createdAt review serviceTitle serviceId customerName')
        .lean()
    ]);

    const completedJobs = bookings.filter((booking) => booking.status === 'completed').length;
    const reviewed = bookings
      .filter((booking) => booking.paymentStatus === 'paid' && booking.review && typeof booking.review.rating === 'number')
      .sort((a, b) => new Date(b.review.createdAt || b.createdAt) - new Date(a.review.createdAt || a.createdAt));
    const ratingBreakdown = [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: reviewed.filter((booking) => Math.round(booking.review.rating) === stars).length
    }));
    const slugById = new Map(services.map((service) => [String(service._id), service.slug]));
    const categories = [...new Set(services.map((service) => service.category))]
      .map((value) => findCategory(value))
      .filter(Boolean)
      .map(({ value, slug: categorySlug, label, icon }) => ({ value, slug: categorySlug, label, icon }));

    res.set('Cache-Control', 'public, max-age=60');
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
        categories,
        stats: {
          completedJobs,
          averageRating: technician.ratingAverage || 0,
          reviewCount: technician.ratingCount || 0,
          ratingBreakdown,
          responseHours: medianResponseHours(bookings),
          activeServices: services.length
        }
      },
      services: await attachTechnicians(services),
      reviews: reviewed.slice(0, REVIEW_LIMIT).map((booking) => ({
        customerName: shortCustomerName(booking.customerName),
        rating: booking.review.rating,
        comment: booking.review.comment || '',
        serviceTitle: booking.serviceTitle,
        serviceSlug: slugById.get(String(booking.serviceId)) || null,
        createdAt: booking.review.createdAt || booking.createdAt
      }))
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load technician' });
  }
};

module.exports = { getTechnicians, getTechnicianBySlug };
