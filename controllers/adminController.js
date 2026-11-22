const mongoose = require('mongoose');
const User = require('../models/User');
const Service = require('../models/Service');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const { ensureTechnicianSlug } = require('../utils/technicians');
const Report = require('../models/Report');

const getUsers = async (req, res) => {
  try {
    const { page = 1, limit = 10, search } = req.query;

    const query = {};
    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(search.trim(), 'i');
      query.$or = [{ name: searchRegex }, { email: searchRegex }, { role: searchRegex }];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 10);
    const skip = (pageNum - 1) * limitNum;

    const total = await User.countDocuments(query);
    const users = await User.find(query)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    return res.status(200).json({
      success: true,
      count: users.length,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
      currentPage: pageNum,
      users
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch users' });
  }
};

const updateTechnicianVerification = async (req, res) => {
  try {
    if (typeof req.body.verified !== 'boolean') {
      return res.status(400).json({ error: 'Send verified as true or false' });
    }
    const user = await User.findById(req.params.id);
    if (!user || user.role !== 'technician') {
      return res.status(404).json({ error: 'Technician not found' });
    }
    user.verification = req.body.verified
      ? { status: 'verified', verifiedAt: new Date() }
      : { status: 'unverified', verifiedAt: null };
    await user.save();
    return res.status(200).json({
      success: true,
      message: req.body.verified ? 'Technician verified' : 'Verification removed',
      user: { id: user._id, name: user.name, role: user.role, verification: user.verification }
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to update verification' });
  }
};

const updateUserRole = async (req, res) => {
  try {
    const { role } = req.body;
    const targetUserId = req.params.id;

    if (!role || !['customer', 'technician', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Valid role is required (customer, technician, admin)' });
    }

    if (req.user.id === targetUserId) {
      return res.status(400).json({ error: 'Admins cannot modify their own role' });
    }

    const user = await User.findById(targetUserId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    user.role = role;
    await user.save();
    await ensureTechnicianSlug(user);

    return res.status(200).json({
      success: true,
      message: `User role updated to ${role}`,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to update user role' });
  }
};

const getAllServicesForAdmin = async (req, res) => {
  try {
    const { approvalStatus, category, search } = req.query;

    const query = {};
    if (approvalStatus && approvalStatus !== 'all') {
      query.approvalStatus = approvalStatus;
    }

    if (category && category.trim() !== '' && category !== 'all') {
      query.category = category.trim();
    }

    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(search.trim(), 'i');
      query.$or = [
        { title: searchRegex },
        { category: searchRegex },
        { technicianName: searchRegex },
        { technicianEmail: searchRegex }
      ];
    }

    const services = await Service.find(query).sort({
      approvalStatus: 1,
      createdAt: -1
    });

    return res.status(200).json({
      success: true,
      count: services.length,
      services
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch services for admin' });
  }
};

const moderateService = async (req, res) => {
  try {
    const { approvalStatus } = req.body;

    if (!approvalStatus || !['approved', 'rejected', 'pending'].includes(approvalStatus)) {
      return res.status(400).json({ error: 'Valid approval status required (approved, rejected, pending)' });
    }

    const service = await Service.findById(req.params.id);
    if (!service) {
      return res.status(404).json({ error: 'Service not found' });
    }

    service.approvalStatus = approvalStatus;
    await service.save();

    return res.status(200).json({
      success: true,
      message: `Service status set to ${approvalStatus}`,
      service
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to moderate service' });
  }
};

const getAdminStats = async (req, res) => {
  try {
    const [
      totalUsers,
      totalTechnicians,
      totalCustomers,
      pendingServices,
      totalServices,
      totalBookings,
      revenueResult,
      openReports,
      verifiedTechnicians
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'technician' }),
      User.countDocuments({ role: 'customer' }),
      Service.countDocuments({ approvalStatus: 'pending' }),
      Service.countDocuments(),
      Booking.countDocuments(),
      Payment.aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }]),
      Report.countDocuments({ status: 'open' }),
      User.countDocuments({ role: 'technician', 'verification.status': 'verified' })
    ]);

    const totalRevenue = revenueResult.length > 0 ? revenueResult[0].total : 0;

    return res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        totalTechnicians,
        totalCustomers,
        pendingServices,
        totalServices,
        totalBookings,
        totalRevenue,
        openReports,
        verifiedTechnicians
      }
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch admin statistics' });
  }
};

const getAllBookingsForAdmin = async (req, res) => {
  try {
    const { status, search, page = 1, limit = 10 } = req.query;

    const query = {};
    if (status && status !== 'all' && status !== 'All') {
      query.status = status;
    }

    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(search.trim(), 'i');
      query.$or = [
        { serviceTitle: searchRegex },
        { customerName: searchRegex },
        { customerEmail: searchRegex },
        { technicianName: searchRegex },
        { technicianEmail: searchRegex }
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 10);
    const skip = (pageNum - 1) * limitNum;

    const total = await Booking.countDocuments(query);
    const bookings = await Booking.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    return res.status(200).json({
      success: true,
      count: bookings.length,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
      currentPage: pageNum,
      bookings
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch all bookings for admin' });
  }
};

const getAllPaymentsForAdmin = async (req, res) => {
  try {
    const { search, page = 1, limit = 10 } = req.query;

    const query = {};
    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(search.trim(), 'i');
      query.$or = [
        { serviceTitle: searchRegex },
        { customerName: searchRegex },
        { customerEmail: searchRegex },
        { technicianName: searchRegex },
        { transactionId: searchRegex }
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit, 10) || 10);
    const skip = (pageNum - 1) * limitNum;

    const [total, payments, revenueResult] = await Promise.all([
      Payment.countDocuments(query),
      Payment.find(query).sort({ paidAt: -1 }).skip(skip).limit(limitNum),
      Payment.aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }])
    ]);

    const totalRevenue = revenueResult.length > 0 ? revenueResult[0].total : 0;

    return res.status(200).json({
      success: true,
      count: payments.length,
      total,
      totalRevenue,
      totalPages: Math.ceil(total / limitNum) || 1,
      currentPage: pageNum,
      payments
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch all payments for admin' });
  }
};

module.exports = {
  updateTechnicianVerification,
  getUsers,
  updateUserRole,
  getAllServicesForAdmin,
  moderateService,
  getAdminStats,
  getAllBookingsForAdmin,
  getAllPaymentsForAdmin
};
