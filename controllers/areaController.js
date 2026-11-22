const Service = require('../models/Service');
const User = require('../models/User');
const { SERVICE_AREAS, findArea } = require('../constants/areas');
const { PUBLIC_SERVICE_FILTER } = require('../utils/serviceQuery');

const areaStats = async () => {
  const [services, technicians] = await Promise.all([
    Service.aggregate([
      { $match: PUBLIC_SERVICE_FILTER },
      { $unwind: '$areas' },
      { $group: { _id: '$areas', serviceCount: { $sum: 1 }, startingPrice: { $min: '$basePrice' }, technicians: { $addToSet: '$technicianEmail' } } }
    ]),
    User.aggregate([{ $match: { role: 'technician' } }, { $unwind: '$serviceAreas' }, { $group: { _id: '$serviceAreas', count: { $sum: 1 } } }])
  ]);
  const serviceMap = new Map(services.map((entry) => [entry._id, entry]));
  const technicianMap = new Map(technicians.map((entry) => [entry._id, entry.count]));
  return (area) => {
    const entry = serviceMap.get(area.value);
    return {
      ...area,
      slug: area.value,
      serviceCount: entry ? entry.serviceCount : 0,
      technicianCount: Math.max(entry ? entry.technicians.length : 0, technicianMap.get(area.value) || 0),
      startingPrice: entry ? entry.startingPrice : null
    };
  };
};

const getAreas = async (req, res) => {
  try {
    const withStats = await areaStats();
    res.set('Cache-Control', 'public, max-age=300');
    return res.status(200).json({ success: true, areas: SERVICE_AREAS.map(withStats) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load areas' });
  }
};

const getAreaBySlug = async (req, res) => {
  try {
    const area = findArea(String(req.params.slug || '').toLowerCase());
    if (!area) return res.status(404).json({ error: 'Area not found' });
    const withStats = await areaStats();
    res.set('Cache-Control', 'public, max-age=300');
    return res.status(200).json({ success: true, area: withStats(area) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load the area' });
  }
};

module.exports = { getAreas, getAreaBySlug };
