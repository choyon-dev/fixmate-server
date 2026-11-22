const User = require('../models/User');
const { normalizeAreas, areaText } = require('../constants/areas');
const { normalizeAvailability, describeAvailability } = require('../constants/availability');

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

    const { name, phone, area, bio, image, serviceAreas, availability } = req.body;

    if (availability !== undefined && user.role === 'technician') {
      const nextAvailability = normalizeAvailability(availability);
      if (!nextAvailability) {
        return res.status(400).json({ error: 'Choose at least one working day and a start time before the end time' });
      }
      user.availability = nextAvailability;
    }

    if (name !== undefined && name.trim() !== '') {
      user.name = name.trim();
    }
    if (phone !== undefined) {
      user.phone = phone.trim();
    }
    if (serviceAreas !== undefined && user.role === 'technician') {
      const nextAreas = normalizeAreas(serviceAreas);
      if (nextAreas.length === 0) {
        return res.status(400).json({ error: 'Choose at least one service area' });
      }
      user.serviceAreas = nextAreas;
      user.area = `${areaText(nextAreas)}, Dhaka`;
    } else if (area !== undefined) {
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
        slug: user.slug,
        serviceAreas: user.serviceAreas,
        availability: describeAvailability(user.availability),
        verification: user.verification,
        createdAt: user.createdAt
      }
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to update user profile' });
  }
};

module.exports = {
  getProfile,
  updateProfile
};
