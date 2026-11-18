const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },
    category: {
      type: String,
      required: true,
      enum: [
        'Smartphone',
        'Laptop & PC',
        'AC',
        'Refrigerator',
        'TV',
        'Washing Machine',
        'Electrical'
      ],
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
    serviceMode: {
      type: String,
      required: true,
      enum: ['Home Visit', 'Shop Drop-off'],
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

serviceSchema.index({ title: 'text', description: 'text', serviceArea: 'text' });

module.exports = mongoose.model('Service', serviceSchema);
