const Service = require('../models/Service');
const Booking = require('../models/Booking');
const { SERVICE_CATEGORIES, findCategoryBySlug } = require('../constants/categories');

const getPublicCategories = async (req, res) => {
  try {
    const stats = await Service.aggregate([
      { $match: { approvalStatus: 'approved', isAvailable: true } },
      { $group: { _id: '$category', serviceCount: { $sum: 1 }, startingPrice: { $min: '$basePrice' } } }
    ]);
    const statsByCategory = new Map(stats.map((entry) => [entry._id, entry]));

    const categories = SERVICE_CATEGORIES.map((category) => {
      const entry = statsByCategory.get(category.value);
      return {
        ...category,
        serviceCount: entry ? entry.serviceCount : 0,
        startingPrice: entry ? entry.startingPrice : null
      };
    });

    res.set('Cache-Control', 'public, max-age=300');
    return res.status(200).json({ success: true, categories });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load service categories' });
  }
};

const getCategoryBySlug = async (req, res) => {
  try {
    const category = findCategoryBySlug(String(req.params.slug || '').toLowerCase());
    if (!category) {
      return res.status(404).json({ error: 'Category not found' });
    }
    const [entry] = await Service.aggregate([
      { $match: { approvalStatus: 'approved', isAvailable: true, category: category.value } },
      { $group: { _id: null, serviceCount: { $sum: 1 }, startingPrice: { $min: '$basePrice' } } }
    ]);
    res.set('Cache-Control', 'public, max-age=300');
    return res.status(200).json({
      success: true,
      category: { ...category, serviceCount: entry ? entry.serviceCount : 0, startingPrice: entry ? entry.startingPrice : null }
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load the category' });
  }
};

const getAdminCategories = async (req, res) => {
  try {
    const [serviceStats, bookingStats] = await Promise.all([
      Service.aggregate([
        {
          $group: {
            _id: '$category',
            total: { $sum: 1 },
            approved: { $sum: { $cond: [{ $eq: ['$approvalStatus', 'approved'] }, 1, 0] } },
            pending: { $sum: { $cond: [{ $eq: ['$approvalStatus', 'pending'] }, 1, 0] } },
            rejected: { $sum: { $cond: [{ $eq: ['$approvalStatus', 'rejected'] }, 1, 0] } },
            available: { $sum: { $cond: ['$isAvailable', 1, 0] } }
          }
        }
      ]),
      Booking.aggregate([{ $group: { _id: '$category', bookings: { $sum: 1 } } }])
    ]);

    const servicesByCategory = new Map(serviceStats.map((entry) => [entry._id, entry]));
    const bookingsByCategory = new Map(bookingStats.map((entry) => [entry._id, entry.bookings]));

    const categories = SERVICE_CATEGORIES.map((category) => {
      const entry = servicesByCategory.get(category.value);
      return {
        ...category,
        services: {
          total: entry ? entry.total : 0,
          approved: entry ? entry.approved : 0,
          pending: entry ? entry.pending : 0,
          rejected: entry ? entry.rejected : 0,
          available: entry ? entry.available : 0
        },
        bookings: bookingsByCategory.get(category.value) || 0
      };
    });

    return res.status(200).json({ success: true, categories });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load category statistics' });
  }
};

module.exports = { getPublicCategories, getCategoryBySlug, getAdminCategories };
