const mongoose = require('mongoose');
const { CATEGORY_ICONS } = require('../constants/categories');

const categorySchema = new mongoose.Schema(
  {
    value: { type: String, required: true, unique: true, trim: true, immutable: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
    label: { type: String, required: true, trim: true, maxlength: 40 },
    description: { type: String, required: true, trim: true, maxlength: 200 },
    icon: { type: String, required: true, enum: [...CATEGORY_ICONS] },
    defaultImage: { type: String, required: true, trim: true },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Category', categorySchema);
