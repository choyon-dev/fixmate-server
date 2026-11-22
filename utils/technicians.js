const mongoose = require('mongoose');
const { uniqueSlug, technicianSlugText } = require('./slug');

const ensureTechnicianSlug = async (user) => {
  if (!user || user.role !== 'technician' || user.slug) return user;
  const User = mongoose.model('User');
  const slug = await uniqueSlug(User, technicianSlugText(user.name, user._id), { excludeId: user._id, fallback: 'technician' });
  await User.updateOne({ _id: user._id }, { $set: { slug } });
  user.slug = slug;
  return user;
};

const refreshTechnicianRating = async (technicianEmail) => {
  const Booking = mongoose.model('Booking');
  const User = mongoose.model('User');
  const [result] = await Booking.aggregate([
    { $match: { technicianEmail, paymentStatus: 'paid', 'review.rating': { $exists: true, $ne: null } } },
    { $group: { _id: null, average: { $avg: '$review.rating' }, count: { $sum: 1 } } }
  ]);
  const averageRating = result ? Math.round(result.average * 10) / 10 : 0;
  const reviewCount = result ? result.count : 0;
  await User.updateOne({ email: technicianEmail, role: 'technician' }, { $set: { ratingAverage: averageRating, ratingCount: reviewCount } });
  return { averageRating, reviewCount };
};

const publicService = (service) => {
  const { technicianEmail, previousSlugs, __v, ...rest } = service;
  return rest;
};

const isVerified = (user) => user?.verification?.status === 'verified';

const attachTechnicians = async (services) => {
  if (!services.length) return services;
  const User = mongoose.model('User');
  const emails = [...new Set(services.map((service) => service.technicianEmail))];
  const technicians = await User.find({ email: { $in: emails }, role: 'technician' })
    .select('email name slug verification')
    .lean();
  const byEmail = new Map(technicians.map((technician) => [technician.email, technician]));
  return services.map((service) => {
    const technician = byEmail.get(service.technicianEmail);
    return {
      ...publicService(service),
      technician: {
        name: technician?.name || service.technicianName,
        slug: technician?.slug || null,
        verified: isVerified(technician)
      }
    };
  });
};

const shortCustomerName = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Customer';
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
};

const medianResponseHours = (bookings) => {
  const hours = bookings
    .map((booking) => {
      const accepted = (booking.statusHistory || []).find((entry) => entry.status === 'accepted');
      if (!accepted || !booking.createdAt) return null;
      return (new Date(accepted.changedAt) - new Date(booking.createdAt)) / 36e5;
    })
    .filter((value) => value !== null && value >= 0)
    .sort((a, b) => a - b);
  if (hours.length === 0) return null;
  const middle = Math.floor(hours.length / 2);
  const median = hours.length % 2 ? hours[middle] : (hours[middle - 1] + hours[middle]) / 2;
  return Math.round(median * 10) / 10;
};

module.exports = {
  ensureTechnicianSlug,
  refreshTechnicianRating,
  attachTechnicians,
  isVerified,
  publicService,
  shortCustomerName,
  medianResponseHours
};
