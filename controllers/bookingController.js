const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Service = require('../models/Service');

const createBooking = async (req, res) => {
  try {
    const serviceId = req.body.serviceId;
    const customerPhone = req.body.customerPhone || req.body.phone;
    const address = req.body.address || req.body.serviceAddress;
    const preferredDate = req.body.preferredDate || req.body.bookingDate;
    const problemDescription = req.body.problemDescription || req.body.issueDescription;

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

const getTechnicianBookings = async (req, res) => {
  try {
    const query = { technicianEmail: req.user.email };
    if (req.query.status && req.query.status.trim() !== '' && req.query.status !== 'All') {
      query.status = req.query.status.trim();
    }

    const bookings = await Booking.find(query).sort({ createdAt: -1 });
    return res.status(200).json({ success: true, count: bookings.length, bookings });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch technician bookings' });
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

const cancelBooking = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    if (booking.customerEmail !== req.user.email) {
      return res.status(403).json({ error: 'Forbidden: You do not own this booking' });
    }

    if (booking.status !== 'requested') {
      return res.status(400).json({
        error: `Booking can only be cancelled while in requested status. Current status: ${booking.status}`
      });
    }

    booking.status = 'cancelled';
    booking.statusHistory.push({
      status: 'cancelled',
      changedAt: new Date(),
      changedBy: req.user.email
    });

    await booking.save();

    return res.status(200).json({
      success: true,
      message: 'Booking cancelled successfully',
      booking
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to cancel booking' });
  }
};

const updateBookingStatus = async (req, res) => {
  try {
    const { status: nextStatus, finalAmount } = req.body;

    if (!nextStatus) {
      return res.status(400).json({ error: 'Target status is required' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    if (booking.technicianEmail !== req.user.email) {
      return res.status(403).json({ error: 'Forbidden: You are not assigned to this job' });
    }

    const currentStatus = booking.status;
    let isValidTransition = false;

    if (currentStatus === 'requested' && (nextStatus === 'accepted' || nextStatus === 'rejected')) {
      isValidTransition = true;
    } else if (currentStatus === 'accepted' && nextStatus === 'in-progress') {
      isValidTransition = true;
    } else if (currentStatus === 'in-progress' && nextStatus === 'completed') {
      if (finalAmount === undefined || Number(finalAmount) <= 0) {
        return res.status(400).json({
          error: 'A positive final amount is required when completing a job'
        });
      }
      booking.finalAmount = Number(finalAmount);
      isValidTransition = true;
    }

    if (!isValidTransition) {
      return res.status(400).json({
        error: `Invalid status transition from "${currentStatus}" to "${nextStatus}"`
      });
    }

    booking.status = nextStatus;
    booking.statusHistory.push({
      status: nextStatus,
      changedAt: new Date(),
      changedBy: req.user.email
    });

    await booking.save();

    return res.status(200).json({
      success: true,
      message: `Job status updated to ${nextStatus}`,
      booking
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to update job status' });
  }
};

const submitReview = async (req, res) => {
  try {
    const { rating, comment } = req.body;

    if (rating === undefined || Number(rating) < 1 || Number(rating) > 5) {
      return res.status(400).json({ error: 'Rating must be an integer between 1 and 5' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    if (booking.customerEmail !== req.user.email) {
      return res.status(403).json({ error: 'Forbidden: You do not own this booking' });
    }

    if (booking.paymentStatus !== 'paid') {
      return res.status(400).json({ error: 'Reviews can only be submitted for paid bookings' });
    }

    booking.review = {
      rating: Math.round(Number(rating)),
      comment: comment ? String(comment).trim() : '',
      createdAt: new Date()
    };

    await booking.save();

    return res.status(200).json({
      success: true,
      message: 'Review submitted successfully',
      review: booking.review
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to submit review' });
  }
};

module.exports = {
  createBooking,
  getMyBookings,
  getTechnicianBookings,
  getBookingById,
  cancelBooking,
  updateBookingStatus,
  submitReview
};
