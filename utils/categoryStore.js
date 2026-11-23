const mongoose = require('mongoose');
const { SERVICE_CATEGORIES } = require('../constants/categories');

const toPublic = (category, index) => ({
  value: category.value,
  slug: category.slug,
  label: category.label,
  description: category.description,
  icon: category.icon,
  defaultImage: category.defaultImage || category.featureImage,
  featureImage: category.featureImage || category.defaultImage,
  order: typeof category.order === 'number' ? category.order : index,
  active: category.active !== false
});

let categories = SERVICE_CATEGORIES.map(toPublic);

const refreshCategories = async () => {
  const Category = mongoose.model('Category');
  const stored = await Category.find({}).sort({ order: 1, createdAt: 1 }).lean();
  if (stored.length) categories = stored.map(toPublic);
  return categories;
};

const allCategories = () => categories;
const activeCategories = () => categories.filter((category) => category.active);
const findCategory = (value) => categories.find((category) => category.value === value) || null;
const findCategoryBySlug = (slug) => categories.find((category) => category.slug === slug) || null;
const resolveCategory = (valueOrSlug) => {
  const category = findCategory(valueOrSlug) || findCategoryBySlug(valueOrSlug);
  return category && category.active ? category : null;
};

module.exports = { refreshCategories, allCategories, activeCategories, findCategory, findCategoryBySlug, resolveCategory };
