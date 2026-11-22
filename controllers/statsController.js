const User = require('../models/User');
const Service = require('../models/Service');
const Booking = require('../models/Booking');

const getPublicStats = async (req, res) => {
  try {
    const [services, technicians, verifiedTechnicians, completedJobs] = await Promise.all([
      Service.countDocuments({ approvalStatus: 'approved', isAvailable: true }),
      User.countDocuments({ role: 'technician' }),
      User.countDocuments({ role: 'technician', 'verification.status': 'verified' }),
      Booking.countDocuments({ status: 'completed' })
    ]);

    res.set('Cache-Control', 'public, max-age=60');
    return res.status(200).json({
      success: true,
      stats: { services, technicians, verifiedTechnicians, completedJobs }
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load platform stats' });
  }
};

module.exports = { getPublicStats };
