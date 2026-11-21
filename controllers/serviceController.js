const mongoose = require('mongoose');
const Service = require('../models/Service');
const Booking = require('../models/Booking');
const User = require('../models/User');
const { verifyToken: decodeJwt } = require('../utils/jwt');

const getServiceRatingStats = async (serviceId) => {
  const result = await Booking.aggregate([
    {
      $match: {
        serviceId: new mongoose.Types.ObjectId(serviceId),
        paymentStatus: 'paid',
        'review.rating': { $exists: true, $ne: null }
      }
    },
    {
      $group: {
        _id: '$serviceId',
        averageRating: { $avg: '$review.rating' },
        reviewCount: { $sum: 1 }
      }
    }
  ]);

  if (result.length > 0) {
    return {
      averageRating: Number(result[0].averageRating.toFixed(1)),
      reviewCount: result[0].reviewCount
    };
  }
  return { averageRating: 0, reviewCount: 0 };
};

const getAllServices = async (req, res) => {
  try {
    const { search, category, serviceMode, sort, page = 1, limit = 9 } = req.query;

    const query = {
      approvalStatus: 'approved',
      isAvailable: true
    };

    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(search.trim(), 'i');
      query.$or = [
        { title: searchRegex },
        { category: searchRegex },
        { serviceArea: searchRegex },
        { description: searchRegex }
      ];
    }

    if (category && category.trim() !== '' && category !== 'All') {
      query.category = category.trim();
    }

    if (serviceMode && serviceMode.trim() !== '' && serviceMode !== 'All') {
      query.serviceMode = serviceMode.trim();
    }

    let sortOptions = { createdAt: -1 };
    if (sort === 'price_asc' || sort === 'price-asc' || req.query.sortBy === 'price-asc' || req.query.sortBy === 'price_asc') {
      sortOptions = { basePrice: 1 };
    } else if (sort === 'price_desc' || sort === 'price-desc' || req.query.sortBy === 'price-desc' || req.query.sortBy === 'price_desc') {
      sortOptions = { basePrice: -1 };
    } else if (sort === 'newest') {
      sortOptions = { createdAt: -1 };
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 9);
    const skip = (pageNum - 1) * limitNum;

    const total = await Service.countDocuments(query);
    const rawServices = await Service.find(query)
      .sort(sortOptions)
      .skip(skip)
      .limit(limitNum)
      .lean();

    const services = await Promise.all(
      rawServices.map(async (service) => {
        const stats = await getServiceRatingStats(service._id);
        return {
          ...service,
          averageRating: stats.averageRating,
          reviewCount: stats.reviewCount
        };
      })
    );

    return res.status(200).json({
      success: true,
      count: services.length,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
      currentPage: pageNum,
      services
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to query services' });
  }
};

const getFeaturedServices = async (req, res) => {
  try {
    const rawServices = await Service.find({
      approvalStatus: 'approved',
      isAvailable: true
    })
      .sort({ createdAt: -1 })
      .limit(6)
      .lean();

    const services = await Promise.all(
      rawServices.map(async (service) => {
        const stats = await getServiceRatingStats(service._id);
        return {
          ...service,
          averageRating: stats.averageRating,
          reviewCount: stats.reviewCount
        };
      })
    );

    return res.status(200).json({ success: true, count: services.length, services });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch featured services' });
  }
};

const getServiceById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ error: 'Service not found' });
    }

    const service = await Service.findById(req.params.id).lean();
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

    const [stats, technicianUser] = await Promise.all([
      getServiceRatingStats(service._id),
      User.findOne({ email: service.technicianEmail, role: 'technician' }).select('name image area bio').lean()
    ]);

    const technician = technicianUser
      ? {
          name: technicianUser.name,
          image: technicianUser.image || '',
          area: technicianUser.area || '',
          bio: technicianUser.bio || ''
        }
      : { name: service.technicianName, image: '', area: '', bio: '' };

    return res.status(200).json({
      success: true,
      service: {
        ...service,
        technician,
        averageRating: stats.averageRating,
        reviewCount: stats.reviewCount
      }
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch service' });
  }
};

const getServiceReviews = async (req, res) => {
  try {
    const serviceId = req.params.id;
    if (!mongoose.Types.ObjectId.isValid(serviceId)) {
      return res.status(400).json({ error: 'Invalid service identifier' });
    }

    const bookings = await Booking.find({
      serviceId,
      paymentStatus: 'paid',
      'review.rating': { $exists: true, $ne: null }
    })
      .select('customerName customerEmail review createdAt')
      .sort({ 'review.createdAt': -1 });

    const reviews = bookings.map((b) => ({
      customerName: b.customerName,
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
      serviceArea
    } = req.body;

    if (
      !title ||
      !category ||
      !description ||
      !image ||
      !basePrice ||
      !estimatedDuration ||
      !serviceMode ||
      !serviceArea
    ) {
      return res.status(400).json({ error: 'All service fields are required' });
    }

    if (Number(basePrice) <= 0) {
      return res.status(400).json({ error: 'Base price must be greater than zero' });
    }

    const service = await Service.create({
      title: title.trim(),
      category,
      description: description.trim(),
      image,
      basePrice: Number(basePrice),
      estimatedDuration,
      serviceMode,
      serviceArea: serviceArea.trim(),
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
