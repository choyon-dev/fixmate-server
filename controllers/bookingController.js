const mongoose = require('mongoose');
const { refreshServiceRating } = require('../utils/serviceStats');
const Booking = require('../models/Booking');
const Service = require('../models/Service');
const Payment = require('../models/Payment');
const PDFDocument = require('pdfkit');
const { maxFinalAmountFor } = require('../constants/booking');
const { refreshTechnicianRating } = require('../utils/technicians');
const User = require('../models/User');
const { describeAvailability } = require('../constants/availability');
const { notify, notifyBookingStatus } = require('../utils/notifications');

const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const dhakaWeekday = (date) => new Date(date.getTime() + DHAKA_OFFSET_MS).getUTCDay();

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

    const technician = await User.findOne({ email: service.technicianEmail }).select('availability').lean();
    const availability = describeAvailability(technician?.availability);
    if (!availability.days.some((day) => day.value === dhakaWeekday(bookingDate))) {
      const workingDays = availability.days.map((day) => day.label).join(', ');
      return res.status(400).json({
        error: `${service.technicianName} does not work on that day. Pick one of: ${workingDays}.`,
        workingDays: availability.days.map((day) => day.value)
      });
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

    await notify({
      to: booking.technicianEmail,
      type: 'booking-requested',
      title: 'New repair request',
      body: `${booking.customerName} requested ${booking.serviceTitle} for ${booking.preferredDate.toDateString()}.`,
      link: '/dashboard/technician/requests'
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
    await notify({
      to: booking.technicianEmail,
      type: 'booking-cancelled',
      title: 'A repair request was cancelled',
      body: `${booking.customerName} cancelled the request for ${booking.serviceTitle}.`,
      link: '/dashboard/technician/requests'
    });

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
      if (finalAmount === undefined || !Number.isFinite(Number(finalAmount)) || Number(finalAmount) <= 0) {
        return res.status(400).json({
          error: 'A positive final amount is required when completing a job'
        });
      }
      const maxFinalAmount = maxFinalAmountFor(booking.basePrice);
      if (Number(finalAmount) > maxFinalAmount) {
        return res.status(400).json({
          error: `The final amount can be at most $${maxFinalAmount} for this service`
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
    await notifyBookingStatus(booking);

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
    await refreshServiceRating(booking.serviceId);
    await refreshTechnicianRating(booking.technicianEmail);
    await notify({
      to: booking.technicianEmail,
      type: 'review-received',
      title: `New ${booking.review.rating} star review`,
      body: `${booking.customerName} reviewed ${booking.serviceTitle}.`,
      link: '/dashboard/technician'
    });

    return res.status(200).json({
      success: true,
      message: 'Review submitted successfully',
      review: booking.review
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to submit review' });
  }
};

const downloadInvoice = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid booking identifier' });
    }

    const booking = await Booking.findById(id);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const isCustomerOwner = booking.customerEmail === req.user.email;
    const isAdmin = req.user.role === 'admin';

    if (!isCustomerOwner && !isAdmin) {
      return res.status(403).json({ error: 'Forbidden: Access denied to this invoice' });
    }

    if (booking.paymentStatus !== 'paid') {
      return res.status(400).json({ error: 'Invoice is only available for paid bookings' });
    }

    const payment = await Payment.findOne({ bookingId: booking._id });

    const doc = new PDFDocument({ margin: 50 });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="FixMate-Invoice-${booking._id}.pdf"`
    );

    doc.pipe(res);

    doc
      .fillColor('#06B6D4')
      .fontSize(24)
      .text('FIXMATE', 50, 50)
      .fontSize(10)
      .fillColor('#64748B')
      .text('Smart Device & Appliance Repair Services', 50, 78)
      .text('https://fixmate.io', 50, 92);

    doc
      .fontSize(20)
      .fillColor('#0F172A')
      .text('TAX INVOICE', 350, 50, { align: 'right' })
      .fontSize(10)
      .fillColor('#64748B')
      .text(`Invoice No: INV-${booking._id.toString().slice(-8).toUpperCase()}`, 350, 78, { align: 'right' })
      .text(`Date: ${payment ? new Date(payment.paidAt).toLocaleDateString() : new Date().toLocaleDateString()}`, 350, 92, { align: 'right' });

    doc
      .strokeColor('#CBD5E1')
      .lineWidth(1)
      .moveTo(50, 115)
      .lineTo(550, 115)
      .stroke();

    doc
      .fontSize(11)
      .fillColor('#0F172A')
      .text('CUSTOMER DETAILS:', 50, 130)
      .fontSize(10)
      .fillColor('#334155')
      .text(`Name: ${booking.customerName}`, 50, 146)
      .text(`Email: ${booking.customerEmail}`, 50, 160)
      .text(`Phone: ${booking.customerPhone}`, 50, 174)
      .text(`Address: ${booking.address}`, 50, 188);

    doc
      .fontSize(11)
      .fillColor('#0F172A')
      .text('SERVICE TECHNICIAN:', 320, 130)
      .fontSize(10)
      .fillColor('#334155')
      .text(`Name: ${booking.technicianName}`, 320, 146)
      .text(`Contact: ${booking.technicianEmail}`, 320, 160)
      .text(`Status: Completed & Verified`, 320, 174);

    doc
      .strokeColor('#CBD5E1')
      .lineWidth(1)
      .moveTo(50, 215)
      .lineTo(550, 215)
      .stroke();

    doc
      .rect(50, 230, 500, 24)
      .fill('#0F172A');

    doc
      .fillColor('#FFFFFF')
      .fontSize(10)
      .text('Description', 60, 237)
      .text('Category', 280, 237)
      .text('Amount', 480, 237, { align: 'right' });

    doc
      .fillColor('#1E293B')
      .fontSize(10)
      .text(booking.serviceTitle, 60, 265, { width: 210 })
      .text(booking.category, 280, 265)
      .text(`$${Number(booking.finalAmount).toFixed(2)}`, 450, 265, { width: 90, align: 'right' });

    doc
      .fontSize(9)
      .fillColor('#64748B')
      .text(`Reported Issue: ${booking.problemDescription.slice(0, 120)}...`, 60, 295, { width: 480 });

    doc
      .strokeColor('#E2E8F0')
      .lineWidth(1)
      .moveTo(50, 325)
      .lineTo(550, 325)
      .stroke();

    doc
      .fontSize(10)
      .fillColor('#475569')
      .text('Subtotal:', 350, 340)
      .text(`$${Number(booking.finalAmount).toFixed(2)}`, 450, 340, { width: 90, align: 'right' })
      .text('Taxes & Surcharges (0%):', 350, 356)
      .text('$0.00', 450, 356, { width: 90, align: 'right' })
      .fontSize(12)
      .fillColor('#0F172A')
      .text('Total Paid:', 350, 376)
      .text(`$${Number(booking.finalAmount).toFixed(2)}`, 450, 376, { width: 90, align: 'right' });

    doc
      .rect(50, 420, 500, 45)
      .fill('#F0FDFA')
      .stroke('#06B6D4');

    doc
      .fillColor('#0F766E')
      .fontSize(11)
      .text('PAYMENT CONFIRMED — STATUS: PAID', 65, 430)
      .fontSize(9)
      .fillColor('#115E59')
      .text(`Transaction Reference: ${payment ? payment.transactionId : 'N/A'} | Payment Provider: Stripe (Credit/Debit Card)`, 65, 446);

    doc
      .fontSize(9)
      .fillColor('#94A3B8')
      .text('FixMate warranty policy: All micro-soldering and mechanical replacements carry a 6-month repair warranty.', 50, 520, { align: 'center' })
      .text('Support: support@fixmate.io | Emergency Hotline: +880 1700 000 001', 50, 535, { align: 'center' });

    doc.end();
  } catch (err) {
    if (!res.headersSent) {
      return res.status(500).json({ error: err.message || 'Failed to generate PDF invoice' });
    }
  }
};

module.exports = {
  createBooking,
  getMyBookings,
  getTechnicianBookings,
  getBookingById,
  cancelBooking,
  updateBookingStatus,
  submitReview,
  downloadInvoice
};
