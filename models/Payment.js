const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    bookingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
      unique: true,
      index: true
    },
    serviceTitle: {
      type: String,
      required: true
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
    amount: {
      type: Number,
      required: true
    },
    currency: {
      type: String,
      default: 'usd'
    },
    transactionId: {
      type: String,
      required: true
    },
    stripeSessionId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    paymentStatus: {
      type: String,
      enum: ['paid'],
      default: 'paid'
    },
    paidAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Payment', paymentSchema);
