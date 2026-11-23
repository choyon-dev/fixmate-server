const Service = require('../models/Service');
const Booking = require('../models/Booking');
const { activeCategories, allCategories, findCategoryBySlug, refreshCategories } = require('../utils/categoryStore');
const Category = require('../models/Category');
const { CATEGORY_ICONS } = require('../constants/categories');
const { slugify } = require('../utils/slug');

const getPublicCategories = async (req, res) => {
  try {
    const stats = await Service.aggregate([
      { $match: { approvalStatus: 'approved', isAvailable: true } },
      { $group: { _id: '$category', serviceCount: { $sum: 1 }, startingPrice: { $min: '$basePrice' } } }
    ]);
    const statsByCategory = new Map(stats.map((entry) => [entry._id, entry]));

    const categories = activeCategories().map((category) => {
      const entry = statsByCategory.get(category.value);
      return {
        ...category,
        serviceCount: entry ? entry.serviceCount : 0,
        startingPrice: entry ? entry.startingPrice : null
      };
    });

    res.set('Cache-Control', 'public, max-age=300');
    return res.status(200).json({ success: true, categories });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load service categories' });
  }
};

const getCategoryBySlug = async (req, res) => {
  try {
    const category = findCategoryBySlug(String(req.params.slug || '').toLowerCase());
    if (!category || !category.active) {
      return res.status(404).json({ error: 'Category not found' });
    }
    const [entry] = await Service.aggregate([
      { $match: { approvalStatus: 'approved', isAvailable: true, category: category.value } },
      { $group: { _id: null, serviceCount: { $sum: 1 }, startingPrice: { $min: '$basePrice' } } }
    ]);
    res.set('Cache-Control', 'public, max-age=300');
    return res.status(200).json({
      success: true,
      category: { ...category, serviceCount: entry ? entry.serviceCount : 0, startingPrice: entry ? entry.startingPrice : null }
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load the category' });
  }
};

const getAdminCategories = async (req, res) => {
  try {
    const [serviceStats, bookingStats] = await Promise.all([
      Service.aggregate([
        {
          $group: {
            _id: '$category',
            total: { $sum: 1 },
            approved: { $sum: { $cond: [{ $eq: ['$approvalStatus', 'approved'] }, 1, 0] } },
            pending: { $sum: { $cond: [{ $eq: ['$approvalStatus', 'pending'] }, 1, 0] } },
            rejected: { $sum: { $cond: [{ $eq: ['$approvalStatus', 'rejected'] }, 1, 0] } },
            available: { $sum: { $cond: ['$isAvailable', 1, 0] } }
          }
        }
      ]),
      Booking.aggregate([{ $group: { _id: '$category', bookings: { $sum: 1 } } }])
    ]);

    const servicesByCategory = new Map(serviceStats.map((entry) => [entry._id, entry]));
    const bookingsByCategory = new Map(bookingStats.map((entry) => [entry._id, entry.bookings]));

    const categories = allCategories().map((category) => {
      const entry = servicesByCategory.get(category.value);
      return {
        ...category,
        services: {
          total: entry ? entry.total : 0,
          approved: entry ? entry.approved : 0,
          pending: entry ? entry.pending : 0,
          rejected: entry ? entry.rejected : 0,
          available: entry ? entry.available : 0
        },
        bookings: bookingsByCategory.get(category.value) || 0
      };
    });

    return res.status(200).json({ success: true, categories });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load category statistics' });
  }
};

const isHttpsUrl = (value) => typeof value === 'string' && /^https:\/\/\S+$/.test(value.trim());

const readCategoryInput = (body, { partial }) => {
  const input = {};
  const errors = [];
  const text = (key, max) => {
    if (body[key] === undefined) {
      if (!partial) errors.push(`${key} is required`);
      return;
    }
    const value = String(body[key]).trim();
    if (!value || value.length > max) errors.push(`${key} must be 1 to ${max} characters`);
    else input[key] = value;
  };
  text('label', 40);
  text('description', 300);
  if (body.icon !== undefined || !partial) {
    if (!CATEGORY_ICONS.includes(body.icon)) errors.push('Choose an icon from the list');
    else input.icon = body.icon;
  }
  const img = body.featureImage || body.defaultImage;
  if (img !== undefined || !partial) {
    if (!isHttpsUrl(img)) errors.push('The feature photo must be a public https link');
    else {
      input.featureImage = img.trim();
      input.defaultImage = img.trim();
    }
  }
  if (body.order !== undefined) {
    const order = Number(body.order);
    if (!Number.isInteger(order) || order < 0) errors.push('Order must be a whole number from 0');
    else input.order = order;
  }
  if (body.active !== undefined) {
    if (typeof body.active !== 'boolean') errors.push('Active must be true or false');
    else input.active = body.active;
  }
  return { input, errors };
};

const createCategory = async (req, res) => {
  try {
    const { input, errors } = readCategoryInput(req.body, { partial: false });
    if (errors.length) return res.status(400).json({ error: errors[0], errors });
    const slug = slugify(input.label);
    if (!slug) return res.status(400).json({ error: 'The name needs at least one letter or number' });
    if (await Category.exists({ $or: [{ value: input.label }, { slug }] })) {
      return res.status(409).json({ error: 'A category with this name already exists' });
    }
    const order = input.order ?? (await Category.countDocuments());
    const category = await Category.create({ ...input, value: input.label, slug, order, active: input.active ?? true });
    await refreshCategories();
    return res.status(201).json({ success: true, category });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to create the category' });
  }
};

const updateCategory = async (req, res) => {
  try {
    const category = await Category.findOne({ slug: String(req.params.slug || '').toLowerCase() });
    if (!category) return res.status(404).json({ error: 'Category not found' });
    const { input, errors } = readCategoryInput(req.body, { partial: true });
    if (errors.length) return res.status(400).json({ error: errors[0], errors });
    Object.assign(category, input);
    await category.save();
    await refreshCategories();
    return res.status(200).json({ success: true, category });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to update the category' });
  }
};

const deleteCategory = async (req, res) => {
  try {
    const category = await Category.findOne({ slug: String(req.params.slug || '').toLowerCase() });
    if (!category) return res.status(404).json({ error: 'Category not found' });
    const inUse = await Service.countDocuments({ category: category.value });
    if (inUse > 0) {
      return res.status(409).json({ error: `${inUse} services use this category. Hide it instead of deleting it.` });
    }
    await category.deleteOne();
    await refreshCategories();
    return res.status(200).json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to delete the category' });
  }
};

const getCategoryIcons = (req, res) => res.status(200).json({ success: true, icons: CATEGORY_ICONS });

module.exports = { getPublicCategories, getCategoryBySlug, getAdminCategories, createCategory, updateCategory, deleteCategory, getCategoryIcons };
