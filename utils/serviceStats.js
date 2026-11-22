const mongoose = require('mongoose');

const UNIT_HOURS = [
  { pattern: /^(minute|minutes|min|mins)$/, hours: 1 / 60 },
  { pattern: /^(hour|hours|hr|hrs|h)$/, hours: 1 },
  { pattern: /^(day|days)$/, hours: 24 },
  { pattern: /^(week|weeks)$/, hours: 24 * 7 }
];

const parseDurationText = (text) => {
  if (typeof text !== 'string') return null;
  const match = text
    .trim()
    .toLowerCase()
    .match(/^(\d+(?:\.\d+)?)\s*(?:-|–|to)?\s*(\d+(?:\.\d+)?)?\s*([a-z]+)$/);
  if (!match) return null;
  const unit = UNIT_HOURS.find((entry) => entry.pattern.test(match[3]));
  if (!unit) return null;
  const low = Number(match[1]) * unit.hours;
  const high = (match[2] ? Number(match[2]) : Number(match[1])) * unit.hours;
  return { durationMinHours: Math.min(low, high), durationMaxHours: Math.max(low, high) };
};

const computeRatingStats = async (serviceId) => {
  const Booking = mongoose.model('Booking');
  const [result] = await Booking.aggregate([
    {
      $match: {
        serviceId: new mongoose.Types.ObjectId(serviceId),
        paymentStatus: 'paid',
        'review.rating': { $exists: true, $ne: null }
      }
    },
    { $group: { _id: '$serviceId', averageRating: { $avg: '$review.rating' }, reviewCount: { $sum: 1 } } }
  ]);
  return result
    ? { averageRating: Number(result.averageRating.toFixed(1)), reviewCount: result.reviewCount }
    : { averageRating: 0, reviewCount: 0 };
};

const refreshServiceRating = async (serviceId) => {
  const Service = mongoose.model('Service');
  const stats = await computeRatingStats(serviceId);
  await Service.updateOne({ _id: serviceId }, { $set: stats });
  return stats;
};

const areaLabel = (area) => {
  if (typeof area !== 'string') return '';
  const lastComma = area.lastIndexOf(',');
  return lastComma > 0 ? area.slice(0, lastComma).trim() : area.trim();
};

const syncAllServiceStats = async () => {
  const Service = mongoose.model('Service');
  const services = await Service.find({}).select('_id estimatedDuration');
  let unparsed = 0;
  for (const service of services) {
    const duration = parseDurationText(service.estimatedDuration);
    if (!duration) unparsed += 1;
    await Service.updateOne({ _id: service._id }, { $set: duration || { durationMinHours: null, durationMaxHours: null } });
    await refreshServiceRating(service._id);
  }
  return { total: services.length, unparsed };
};

module.exports = { parseDurationText, computeRatingStats, refreshServiceRating, areaLabel, syncAllServiceStats };
