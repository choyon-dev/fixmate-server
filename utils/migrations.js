const mongoose = require('mongoose');
const { slugify } = require('./slug');
const { areasFromText, areaText } = require('../constants/areas');
const { ensureTechnicianSlug, refreshTechnicianRating } = require('./technicians');
const { refreshCategories } = require('./categoryStore');
const { SERVICE_CATEGORIES } = require('../constants/categories');

require('../models/Category');

const migrationSchema = new mongoose.Schema({ name: { type: String, unique: true }, appliedAt: Date });
const Migration = mongoose.models.Migration || mongoose.model('Migration', migrationSchema, 'migrations');

const seedCategories = async () => {
  const Category = mongoose.model('Category');
  for (const [order, category] of SERVICE_CATEGORIES.entries()) {
    await Category.updateOne({ value: category.value }, { $setOnInsert: { ...category, order, active: true } }, { upsert: true });
  }
};

const uniqueServiceSlugs = async () => {
  const Service = mongoose.model('Service');
  const services = await Service.find({}).select('title slug previousSlugs').sort({ createdAt: 1, _id: 1 }).lean();
  const taken = new Set();
  for (const service of services) {
    const root = slugify(service.title) || 'service';
    let candidate = root;
    let suffix = 2;
    while (taken.has(candidate)) {
      candidate = `${root}-${suffix}`;
      suffix += 1;
    }
    taken.add(candidate);
    if (candidate !== service.slug) {
      const previousSlugs = [...new Set([...(service.previousSlugs || []), ...(service.slug ? [service.slug] : [])])].filter(
        (slug) => slug !== candidate
      );
      await Service.updateOne({ _id: service._id }, { $set: { slug: candidate, previousSlugs } });
    }
  }
};

const technicianSlugs = async () => {
  const User = mongoose.model('User');
  const technicians = await User.find({ role: 'technician', $or: [{ slug: { $exists: false } }, { slug: null }, { slug: '' }] })
    .select('name role slug')
    .lean();
  for (const technician of technicians) {
    await ensureTechnicianSlug(technician);
  }
};

const serviceTechnicianIds = async () => {
  const User = mongoose.model('User');
  const Service = mongoose.model('Service');
  const technicians = await User.find({ role: 'technician' }).select('email').lean();
  for (const technician of technicians) {
    await Service.updateMany({ technicianEmail: technician.email }, { $set: { technicianId: technician._id } });
  }
};

const structuredAreas = async () => {
  const User = mongoose.model('User');
  const Service = mongoose.model('Service');
  const services = await Service.find({ $or: [{ areas: { $exists: false } }, { areas: { $size: 0 } }] })
    .select('serviceArea')
    .lean();
  for (const service of services) {
    const areas = areasFromText(service.serviceArea);
    if (areas.length) await Service.updateOne({ _id: service._id }, { $set: { areas } });
  }
  const technicians = await User.find({ role: 'technician', $or: [{ serviceAreas: { $exists: false } }, { serviceAreas: { $size: 0 } }] })
    .select('area')
    .lean();
  for (const technician of technicians) {
    const serviceAreas = areasFromText(technician.area);
    if (serviceAreas.length) {
      await User.updateOne({ _id: technician._id }, { $set: { serviceAreas, area: `${areaText(serviceAreas)}, Dhaka` } });
    }
  }
};

const technicianRatings = async () => {
  const User = mongoose.model('User');
  const technicians = await User.find({ role: 'technician' }).select('email').lean();
  for (const technician of technicians) {
    await refreshTechnicianRating(technician.email);
  }
};

const MIGRATIONS = [
  ['categories-v1', seedCategories],
  ['service-unique-slugs-v1', uniqueServiceSlugs],
  ['technician-slugs-v1', technicianSlugs],
  ['service-technician-ids-v1', serviceTechnicianIds],
  ['structured-areas-v1', structuredAreas],
  ['technician-ratings-v1', technicianRatings]
];

const runMigrations = async ({ force = false } = {}) => {
  const applied = [];
  for (const [name, run] of MIGRATIONS) {
    if (!force && (await Migration.exists({ name }))) continue;
    await run();
    await Migration.updateOne({ name }, { $set: { appliedAt: new Date() } }, { upsert: true });
    applied.push(name);
  }
  await refreshCategories();
  await mongoose.model('Service').syncIndexes();
  await mongoose.model('User').syncIndexes();
  return applied;
};

module.exports = { runMigrations };
