const mongoose = require('mongoose');
const { SERVICE_AREA_VALUES } = require('../constants/areas');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true
    },
    emailVerified: {
      type: Boolean,
      default: false
    },
    password: {
      type: String,
      required: true,
      select: false
    },
    image: {
      type: String,
      default: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&h=200&q=80'
    },
    role: {
      type: String,
      enum: ['customer', 'technician', 'admin'],
      default: 'customer',
      index: true
    },
    phone: {
      type: String,
      default: ''
    },
    area: {
      type: String,
      default: ''
    },
    bio: {
      type: String,
      default: ''
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      sparse: true
    },
    serviceAreas: {
      type: [{ type: String, enum: [...SERVICE_AREA_VALUES] }],
      default: []
    },
    availability: {
      days: { type: [Number], default: undefined },
      startHour: { type: Number, default: undefined },
      endHour: { type: Number, default: undefined }
    },
    verification: {
      status: { type: String, enum: ['unverified', 'verified'], default: 'unverified' },
      verifiedAt: { type: Date, default: null }
    },
    ratingAverage: {
      type: Number,
      default: 0
    },
    ratingCount: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('User', userSchema, 'users');
