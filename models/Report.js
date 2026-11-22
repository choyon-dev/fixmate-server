const mongoose = require('mongoose');
const { REPORT_REASONS, REPORT_TARGETS, REPORT_STATUSES, MAX_REPORT_DETAILS } = require('../constants/reports');

const reportSchema = new mongoose.Schema(
  {
    targetType: { type: String, enum: [...REPORT_TARGETS], required: true },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', default: null },
    serviceTitle: { type: String, default: '' },
    technicianId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    technicianName: { type: String, required: true },
    reason: { type: String, enum: REPORT_REASONS.map((reason) => reason.value), required: true },
    details: { type: String, trim: true, maxlength: MAX_REPORT_DETAILS, default: '' },
    reporterEmail: { type: String, required: true, lowercase: true, index: true },
    reporterName: { type: String, required: true },
    status: { type: String, enum: REPORT_STATUSES.map((status) => status.value), default: 'open', index: true },
    resolutionNote: { type: String, trim: true, maxlength: 500, default: '' },
    resolvedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Report', reportSchema);
