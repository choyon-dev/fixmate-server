const mongoose = require('mongoose');
const User = require('../models/User');
const Booking = require('../models/Booking');
const Service = require('../models/Service');

const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        image: user.image,
        phone: user.phone,
        area: user.area,
        bio: user.bio,
        createdAt: user.createdAt
      }
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch user profile' });
  }
};

const updateProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const { name, phone, area, bio, image } = req.body;

    if (name !== undefined && name.trim() !== '') {
      user.name = name.trim();
    }
    if (phone !== undefined) {
      user.phone = phone.trim();
    }
    if (area !== undefined) {
      user.area = area.trim();
    }
    if (bio !== undefined) {
      user.bio = bio.trim();
    }
    if (image !== undefined && image.trim() !== '') {
      user.image = image.trim();
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        image: user.image,
        phone: user.phone,
        area: user.area,
        bio: user.bio,
        createdAt: user.createdAt
      }
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to update user profile' });
  }
};

const getTechnicianStats = async (req, res) => {
  try {
    const { id } = req.params;
    let query = {};
    if (mongoose.Types.ObjectId.isValid(id)) {
      query = { _id: id, role: 'technician' };
    } else {
      query = { email: id.toLowerCase().trim(), role: 'technician' };
    }

    const technician = await User.findOne(query).select('-password');
    if (!technician) {
      return res.status(404).json({ error: 'Technician not found' });
    }

    const [bookings, services] = await Promise.all([
      Booking.find({ technicianEmail: technician.email }).lean(),
      Service.find({ technicianEmail: technician.email, approvalStatus: 'approved' }).lean()
    ]);

    const totalJobs = bookings.length;
    const completedJobs = bookings.filter((b) => b.status === 'completed' || b.status === 'paid').length;
    const activeJobs = bookings.filter((b) => b.status === 'accepted' || b.status === 'in-progress').length;
    const pendingJobs = bookings.filter((b) => b.status === 'requested').length;

    const ratedBookings = bookings.filter((b) => b.review && typeof b.review.rating === 'number');
    const totalReviews = ratedBookings.length;
    const averageRating = totalReviews > 0
      ? Number((ratedBookings.reduce((sum, b) => sum + b.review.rating, 0) / totalReviews).toFixed(1))
      : 0;

    const categories = [...new Set(services.map((s) => s.category))];
    const completionRate = totalJobs > 0 ? Math.round((completedJobs / totalJobs) * 100) : 100;

    return res.status(200).json({
      success: true,
      technician: {
        id: technician._id,
        name: technician.name,
        email: technician.email,
        phone: technician.phone,
        area: technician.area,
        bio: technician.bio,
        image: technician.image
      },
      stats: {
        totalJobs,
        completedJobs,
        activeJobs,
        pendingJobs,
        completionRate: `${completionRate}%`,
        averageRating,
        totalReviews,
        activeServicesCount: services.length,
        specializations: categories
      }
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch technician statistics' });
  }
};

module.exports = {
  getProfile,
  updateProfile,
  getTechnicianStats
};
