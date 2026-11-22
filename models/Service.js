const mongoose = require('mongoose');
const { findCategory } = require('../utils/categoryStore');
const { SERVICE_MODE_VALUES } = require('../constants/serviceModes');
const { parseDurationText } = require('../utils/serviceStats');
const { uniqueSlug } = require('../utils/slug');
const { SERVICE_AREA_VALUES } = require('../constants/areas');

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
      unique: true,
      sparse: true
    },
    previousSlugs: {
      type: [String],
      default: [],
      index: true
    },
    category: {
      type: String,
      required: true,
      validate: { validator: (value) => Boolean(findCategory(value)), message: 'Unknown service category' },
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
    areas: {
      type: [{ type: String, enum: [...SERVICE_AREA_VALUES] }],
      default: [],
      index: true
    },
    technicianId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      index: true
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
});

serviceSchema.pre('validate', async function assignUniqueSlug() {
  if (this.slug && !this.isModified('title')) return;
  const next = await uniqueSlug(this.constructor, this.title, { excludeId: this._id, fallback: 'service' });
  if (this.slug && this.slug !== next && !this.previousSlugs.includes(this.slug)) {
    this.previousSlugs.push(this.slug);
  }
  this.previousSlugs = this.previousSlugs.filter((slug) => slug !== next);
  this.slug = next;
});

serviceSchema.index({ title: 'text', description: 'text', serviceArea: 'text' });

module.exports = mongoose.model('Service', serviceSchema);
