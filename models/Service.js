const mongoose = require('mongoose');
const { SERVICE_CATEGORY_VALUES } = require('../constants/categories');
const { SERVICE_MODE_VALUES } = require('../constants/serviceModes');
const { parseDurationText } = require('../utils/serviceStats');
const { slugify } = require('../utils/slug');

const serviceSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
      index: true
    },
    category: {
      type: String,
      required: true,
      enum: [...SERVICE_CATEGORY_VALUES],
      index: true
    },
    description: {
      type: String,
      required: true
    },
    image: {
      type: String,
      required: true
    },
    basePrice: {
      type: Number,
      required: true,
      min: 1
    },
    estimatedDuration: {
      type: String,
      required: true
    },
    durationMinHours: {
      type: Number,
      default: null
    },
    durationMaxHours: {
      type: Number,
      default: null,
      index: true
    },
    averageRating: {
      type: Number,
      default: 0,
      index: true
    },
    reviewCount: {
      type: Number,
      default: 0
    },
    serviceMode: {
      type: String,
      required: true,
      enum: [...SERVICE_MODE_VALUES],
      index: true
    },
    serviceArea: {
      type: String,
      required: true
    },
    technicianName: {
      type: String,
      required: true
    },
    technicianEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true
    },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true
    },
    isAvailable: {
      type: Boolean,
      default: true,
      index: true
    }
  },
  {
    timestamps: true
  }
);

serviceSchema.pre('validate', function deriveDurationHours() {
  if (this.isNew || this.isModified('estimatedDuration')) {
    const parsed = parseDurationText(this.estimatedDuration);
    this.durationMinHours = parsed ? parsed.durationMinHours : null;
    this.durationMaxHours = parsed ? parsed.durationMaxHours : null;
  }
  if (!this.slug || this.isModified('title')) {
    this.slug = slugify(this.title);
  }
});

serviceSchema.index({ title: 'text', description: 'text', serviceArea: 'text' });

module.exports = mongoose.model('Service', serviceSchema);
