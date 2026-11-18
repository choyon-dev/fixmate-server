const Service = require('../models/Service');

const getFeaturedServices = async (req, res) => {
  try {
    const services = await Service.find({
      approvalStatus: 'approved',
      isAvailable: true
    })
      .sort({ createdAt: -1 })
      .limit(6);

    return res.status(200).json({ success: true, count: services.length, services });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch featured services' });
  }
};

const getServiceById = async (req, res) => {
  try {
    const service = await Service.findById(req.params.id);
    if (!service) {
      return res.status(404).json({ error: 'Service not found' });
    }

    if (service.approvalStatus !== 'approved' || !service.isAvailable) {
      const token = req.cookies?.token || req.headers.authorization?.replace('Bearer ', '');
      if (!token) {
        return res.status(404).json({ error: 'Service not found' });
      }
    }

    return res.status(200).json({ success: true, service });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch service' });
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
  getFeaturedServices,
  getServiceById,
  createService,
  updateService,
  toggleServiceAvailability,
  deleteService,
  getMyServices
};
