const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Service = require('../models/Service');

const createBooking = async (req, res) => {
  try {
    const {
      serviceId,
      customerPhone,
      address,
      preferredDate,
      problemDescription
    } = req.body;

    if (!serviceId || !customerPhone || !address || !preferredDate || !problemDescription) {
      return res.status(400).json({ error: 'All booking fields are required' });
    }

    if (!mongoose.Types.ObjectId.isValid(serviceId)) {
      return res.status(400).json({ error: 'Invalid service identifier' });
    }

    if (problemDescription.trim().length < 20) {
      return res.status(400).json({
        error: 'Problem description must be at least 20 characters'
      });
    }

    const bookingDate = new Date(preferredDate);
    if (isNaN(bookingDate.getTime())) {
      return res.status(400).json({ error: 'Invalid preferred date' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const checkDate = new Date(bookingDate);
    checkDate.setHours(0, 0, 0, 0);
    if (checkDate < today) {
      return res.status(400).json({ error: 'Preferred date cannot be in the past' });
    }

    const service = await Service.findById(serviceId);
    if (!service || service.approvalStatus !== 'approved' || !service.isAvailable) {
      return res.status(404).json({ error: 'Service is not currently available for booking' });
    }

    if (service.technicianEmail === req.user.email) {
      return res.status(400).json({ error: 'You cannot request your own service' });
    }

    const activeBooking = await Booking.findOne({
      customerEmail: req.user.email,
      serviceId: service._id,
      status: { $in: ['requested', 'accepted', 'in-progress'] }
    });

    if (activeBooking) {
      return res.status(409).json({
        error: 'You already have an active request for this service'
      });
    }

    const booking = await Booking.create({
      serviceId: service._id,
      serviceTitle: service.title,
      serviceImage: service.image,
      category: service.category,
      basePrice: service.basePrice,
      technicianName: service.technicianName,
      technicianEmail: service.technicianEmail,
      customerName: req.user.name,
      customerEmail: req.user.email,
      customerPhone: customerPhone.trim(),
      address: address.trim(),
      preferredDate: bookingDate,
      problemDescription: problemDescription.trim(),
      status: 'requested',
      finalAmount: service.basePrice,
      paymentStatus: 'unpaid',
      statusHistory: [
        {
          status: 'requested',
          changedAt: new Date(),
          changedBy: req.user.email
        }
      ]
    });

    return res.status(201).json({
      success: true,
      message: 'Repair request submitted successfully',
      booking
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to submit repair request' });
  }
};

const getMyBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({ customerEmail: req.user.email }).sort({ createdAt: -1 });
    return res.status(200).json({ success: true, count: bookings.length, bookings });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch customer bookings' });
  }
};

const getBookingById = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const isCustomerOwner = booking.customerEmail === req.user.email;
    const isTechnicianOwner = booking.technicianEmail === req.user.email;
    const isAdmin = req.user.role === 'admin';

    if (!isCustomerOwner && !isTechnicianOwner && !isAdmin) {
      return res.status(403).json({ error: 'Forbidden: Access denied to this booking' });
    }

    return res.status(200).json({ success: true, booking });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch booking' });
  }
};

module.exports = {
  createBooking,
  getMyBookings,
  getBookingById
};
