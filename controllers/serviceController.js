const mongoose = require('mongoose');
const Service = require('../models/Service');
const Booking = require('../models/Booking');
const User = require('../models/User');
const { parseServiceQuery, PUBLIC_SERVICE_FILTER } = require('../utils/serviceQuery');
const { activeCategories, resolveCategory } = require('../utils/categoryStore');
const { SERVICE_AREAS, normalizeAreas, areaText } = require('../constants/areas');
const { maxFinalAmountFor } = require('../constants/booking');
const { WEEKDAYS, HOUR_OPTIONS, describeAvailability } = require('../constants/availability');
const { attachTechnicians, isVerified, publicService, shortCustomerName } = require('../utils/technicians');

const serviceIdentifierQuery = (identifier) =>
  mongoose.Types.ObjectId.isValid(identifier)
    ? { $or: [{ _id: identifier }, { slug: identifier }, { previousSlugs: identifier }] }
    : { $or: [{ slug: identifier }, { previousSlugs: String(identifier).toLowerCase() }] };

const isPublicImageUrl = (value) => typeof value === 'string' && /^https:\/\/\S+$/.test(value.trim());
const { SERVICE_MODES } = require('../constants/serviceModes');
const {
  SORT_OPTIONS,
  DURATION_OPTIONS,
  RATING_OPTIONS,
  DEFAULT_SORT,
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  MAX_SEARCH_LENGTH
} = require('../constants/serviceQuery');
const { verifyToken: decodeJwt } = require('../utils/jwt');

const getAllServices = async (req, res) => {
  try {
    const { filter, sort, page, limit, applied } = parseServiceQuery(req.query);

    const total = await Service.countDocuments(filter);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const services = await Service.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();
    const servicesWithTechnicians = await attachTechnicians(services);

    return res.status(200).json({
      success: true,
      count: services.length,
      total,
      totalPages,
      currentPage: page,
      appliedFilters: applied,
      services: servicesWithTechnicians
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load services' });
  }
};

const bucketCounters = () => {
  const durationCounters = DURATION_OPTIONS.map((option) => [
    option.value,
    {
      $sum: {
        $cond: [
          {
            $and: Object.entries(option.mongo).map(([operator, bound]) => ({
              [operator]: [{ $ifNull: ['$durationMaxHours', -1] }, bound]
            }))
          },
          1,
          0
        ]
      }
    }
  ]);
  const ratingCounters = RATING_OPTIONS.map((option) => [
    `rating_${option.value}`,
    { $sum: { $cond: [{ $and: [{ $gt: ['$reviewCount', 0] }, { $gte: ['$averageRating', option.min] }] }, 1, 0] } }
  ]);
  return Object.fromEntries([...durationCounters, ...ratingCounters]);
};

const countBy = (rows) => new Map(rows.map((row) => [row._id, row.count]));

const getServiceFilters = async (req, res) => {
  try {
    const [facets] = await Service.aggregate([
      { $match: PUBLIC_SERVICE_FILTER },
      {
        $facet: {
          byCategory: [{ $group: { _id: '$category', count: { $sum: 1 } } }],
          byMode: [{ $group: { _id: '$serviceMode', count: { $sum: 1 } } }],
          byArea: [{ $unwind: '$areas' }, { $group: { _id: '$areas', count: { $sum: 1 } } }],
          price: [{ $group: { _id: null, min: { $min: '$basePrice' }, max: { $max: '$basePrice' } } }],
          buckets: [{ $group: { _id: null, ...bucketCounters() } }]
        }
      }
    ]);

    const categoryCounts = countBy(facets.byCategory);
    const modeCounts = countBy(facets.byMode);
    const areaCounts = countBy(facets.byArea);
    const bucketCounts = facets.buckets[0] || {};
    const price = facets.price[0] || { min: 0, max: 0 };

    res.set('Cache-Control', 'public, max-age=300');
    return res.status(200).json({
      success: true,
      categories: activeCategories().map((category) => ({ ...category, serviceCount: categoryCounts.get(category.value) || 0 })),
      serviceModes: SERVICE_MODES.map((mode) => ({ ...mode, serviceCount: modeCounts.get(mode.value) || 0 })),
      areas: SERVICE_AREAS.map((area) => ({ ...area, serviceCount: areaCounts.get(area.value) || 0 })),
      durations: DURATION_OPTIONS.map(({ value, label }) => ({ value, label, serviceCount: bucketCounts[value] || 0 })),
      ratings: RATING_OPTIONS.map(({ value, label, min }) => ({ value, label, min, serviceCount: bucketCounts[`rating_${value}`] || 0 })),
      priceRange: { min: price.min, max: price.max },
      sortOptions: SORT_OPTIONS.map(({ value, label }) => ({ value, label })),
      defaultSort: DEFAULT_SORT,
      pageSize: DEFAULT_PAGE_SIZE,
      maxPageSize: MAX_PAGE_SIZE,
      maxSearchLength: MAX_SEARCH_LENGTH,
      weekdays: WEEKDAYS,
      hourOptions: HOUR_OPTIONS
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load service filters' });
  }
};

const getFeaturedServices = async (req, res) => {
  try {
    const services = await attachTechnicians(await Service.find(PUBLIC_SERVICE_FILTER).sort({ createdAt: -1 }).limit(6).lean());
    return res.status(200).json({ success: true, count: services.length, services });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch featured services' });
  }
};

const getServiceById = async (req, res) => {
  try {
    const identifier = req.params.id;
    const query = serviceIdentifierQuery(identifier);

    const service = await Service.findOne(query).lean();
    if (!service) {
      return res.status(404).json({ error: 'Service not found' });
    }

    if (service.approvalStatus !== 'approved' || !service.isAvailable) {
      const token = req.cookies?.token || req.headers.authorization?.replace('Bearer ', '');
      if (!token) {
        return res.status(404).json({ error: 'Service not found' });
      }

      try {
        const user = decodeJwt(token);
        const isOwner = user && user.email === service.technicianEmail;
        const isAdmin = user && user.role === 'admin';
        if (!isOwner && !isAdmin) {
          return res.status(404).json({ error: 'Service not found' });
        }
      } catch {
        return res.status(404).json({ error: 'Service not found' });
      }
    }

    const [technicianUser, completedJobs] = await Promise.all([
      User.findOne({ email: service.technicianEmail, role: 'technician' })
        .select('name image area bio slug verification ratingAverage ratingCount createdAt availability')
        .lean(),
      Booking.countDocuments({
        technicianEmail: service.technicianEmail,
        status: { $in: ['completed', 'paid'] }
      })
    ]);

    const technician = technicianUser
      ? {
          name: technicianUser.name,
          image: technicianUser.image || '',
          area: technicianUser.area || '',
          bio: technicianUser.bio || '',
          completedJobs: completedJobs || 0,
          slug: technicianUser.slug || null,
          verified: isVerified(technicianUser),
          averageRating: technicianUser.ratingAverage || 0,
          reviewCount: technicianUser.ratingCount || 0,
          memberSince: technicianUser.createdAt,
          availability: describeAvailability(technicianUser.availability)
        }
      : { name: service.technicianName, image: '', area: '', bio: '', completedJobs: 0, slug: null, verified: false, averageRating: 0, reviewCount: 0, memberSince: null };

    return res.status(200).json({
      success: true,
      service: {
        ...publicService(service),
        maxFinalAmount: maxFinalAmountFor(service.basePrice),
        technician
      }
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch service' });
  }
};

const getServiceReviews = async (req, res) => {
  try {
    const identifier = req.params.id;
    let serviceId = identifier;

    if (!mongoose.Types.ObjectId.isValid(identifier)) {
      const targetService = await Service.findOne(serviceIdentifierQuery(identifier)).select('_id').lean();
      if (!targetService) {
        return res.status(404).json({ error: 'Service not found' });
      }
      serviceId = targetService._id;
    }

    const bookings = await Booking.find({
      serviceId,
      paymentStatus: 'paid',
      'review.rating': { $exists: true, $ne: null }
    })
      .select('customerName review createdAt')
      .sort({ 'review.createdAt': -1 });

    const reviews = bookings.map((b) => ({
      customerName: shortCustomerName(b.customerName),
      rating: b.review.rating,
      comment: b.review.comment,
      createdAt: b.review.createdAt
    }));

    const totalReviews = reviews.length;
    const averageRating =
      totalReviews > 0
        ? Number((reviews.reduce((acc, r) => acc + r.rating, 0) / totalReviews).toFixed(1))
        : 0;

    return res.status(200).json({
      success: true,
      serviceId,
      totalReviews,
      averageRating,
      reviews
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch service reviews' });
  }
};

const createService = async (req, res) => {
  try {
    const {
      title,
      category,
      description,
      image,
      basePrice,
      estimatedDuration,
      serviceMode,
      serviceArea,
      areas
    } = req.body;

    if (!title || !category || !description || !basePrice || !estimatedDuration || !serviceMode) {
      return res.status(400).json({ error: 'Title, category, description, price, duration and service mode are required' });
    }

    const categoryOption = resolveCategory(category);
    if (!categoryOption) {
      return res.status(400).json({ error: 'Unknown service category' });
    }

    if (image && !isPublicImageUrl(image)) {
      return res.status(400).json({ error: 'The image must be a public https link' });
    }

    let resolvedAreas = normalizeAreas(areas);
    if (resolvedAreas.length === 0) {
      const technician = await User.findById(req.user.id).select('serviceAreas').lean();
      resolvedAreas = normalizeAreas(technician?.serviceAreas);
    }
    if (resolvedAreas.length === 0) {
      return res.status(400).json({ error: 'Choose at least one service area here or in your profile' });
    }
    const resolvedAreaText = (typeof serviceArea === 'string' && serviceArea.trim()) || areaText(resolvedAreas);

    if (Number(basePrice) <= 0) {
      return res.status(400).json({ error: 'Base price must be greater than zero' });
    }

    const service = await Service.create({
      title: title.trim(),
      category: categoryOption.value,
      description: description.trim(),
      image: image ? image.trim() : categoryOption.defaultImage,
      basePrice: Number(basePrice),
      estimatedDuration,
      serviceMode,
      serviceArea: resolvedAreaText,
      areas: resolvedAreas,
      technicianId: req.user.id,
      technicianName: req.user.name,
      technicianEmail: req.user.email,
      approvalStatus: 'pending',
      isAvailable: true
    });

    return res.status(201).json({
      success: true,
      message: 'Service submitted and pending admin approval',
      service
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to create service' });
  }
};

const updateService = async (req, res) => {
  try {
    const service = await Service.findById(req.params.id);
    if (!service) {
      return res.status(404).json({ error: 'Service not found' });
    }

    if (service.technicianEmail !== req.user.email) {
      return res.status(403).json({ error: 'Forbidden: You do not own this service' });
    }

    const allowedUpdates = [
      'title',
      'category',
      'description',
      'image',
      'basePrice',
      'estimatedDuration',
      'serviceMode',
      'serviceArea'
    ];

    if (req.body.image !== undefined && !isPublicImageUrl(req.body.image)) {
      return res.status(400).json({ error: 'The image must be a public https link' });
    }

    if (req.body.areas !== undefined) {
      const nextAreas = normalizeAreas(req.body.areas);
      if (nextAreas.length === 0) {
        return res.status(400).json({ error: 'Choose at least one service area' });
      }
      service.areas = nextAreas;
      if (req.body.serviceArea === undefined) service.serviceArea = areaText(nextAreas);
    }

    allowedUpdates.forEach((field) => {
      if (req.body[field] !== undefined) {
        service[field] = req.body[field];
      }
    });

    service.approvalStatus = 'pending';
    await service.save();

    return res.status(200).json({
      success: true,
      message: 'Service updated and resubmitted for admin approval',
      service
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to update service' });
  }
};

const toggleServiceAvailability = async (req, res) => {
  try {
    const service = await Service.findById(req.params.id);
    if (!service) {
      return res.status(404).json({ error: 'Service not found' });
    }

    if (service.technicianEmail !== req.user.email) {
      return res.status(403).json({ error: 'Forbidden: You do not own this service' });
    }

    service.isAvailable = !service.isAvailable;
    await service.save();

    return res.status(200).json({
      success: true,
      message: `Service is now ${service.isAvailable ? 'available' : 'unavailable'}`,
      isAvailable: service.isAvailable
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to toggle service availability' });
  }
};

const deleteService = async (req, res) => {
  try {
    const service = await Service.findById(req.params.id);
    if (!service) {
      return res.status(404).json({ error: 'Service not found' });
    }

    if (service.technicianEmail !== req.user.email) {
      return res.status(403).json({ error: 'Forbidden: You do not own this service' });
    }

    await Service.deleteOne({ _id: service._id });

    return res.status(200).json({ success: true, message: 'Service deleted successfully' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to delete service' });
  }
};

const getMyServices = async (req, res) => {
  try {
    const services = await Service.find({ technicianEmail: req.user.email }).sort({ createdAt: -1 });
    return res.status(200).json({ success: true, count: services.length, services });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch technician services' });
  }
};

module.exports = {
  getServiceFilters,
  getAllServices,
  getFeaturedServices,
  getServiceById,
  getServiceReviews,
  createService,
  updateService,
  toggleServiceAvailability,
  deleteService,
  getMyServices
};
