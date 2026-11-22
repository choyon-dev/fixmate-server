const mongoose = require('mongoose');
const { maxFinalAmountFor } = require('../constants/booking');

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      required: true
    },
    changedAt: {
      type: Date,
      default: Date.now
    },
    changedBy: {
      type: String,
      required: true
    }
  },
  { _id: false }
);

const reviewSchema = new mongoose.Schema(
  {
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5
    },
    comment: {
      type: String,
      default: ''
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
      index: true
    },
    serviceTitle: {
      type: String,
      required: true
    },
    serviceImage: {
      type: String,
      required: true
    },
    category: {
      type: String,
      required: true
    },
    basePrice: {
      type: Number,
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
    customerName: {
      type: String,
      required: true
    },
    customerEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true
    },
    customerPhone: {
      type: String,
      required: true
    },
    address: {
      type: String,
      required: true
    },
    preferredDate: {
      type: Date,
      required: true
    },
    problemDescription: {
      type: String,
      required: true,
      minlength: 20
    },
    status: {
      type: String,
      enum: ['requested', 'accepted', 'rejected', 'in-progress', 'completed', 'cancelled'],
      default: 'requested',
      index: true
    },
    finalAmount: {
      type: Number,
      default: function () {
        return this.basePrice;
      }
    },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'paid'],
      default: 'unpaid',
      index: true
    },
    statusHistory: [statusHistorySchema],
    review: {
      type: reviewSchema,
      default: null
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

bookingSchema.virtual('maxFinalAmount').get(function () {
  return maxFinalAmountFor(this.basePrice);
});

bookingSchema.index({ customerEmail: 1, serviceId: 1, status: 1 });

module.exports = mongoose.model('Booking', bookingSchema);
