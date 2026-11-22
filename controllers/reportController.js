const mongoose = require('mongoose');
const Report = require('../models/Report');
const Service = require('../models/Service');
const User = require('../models/User');
const { REPORT_REASONS, REPORT_TARGETS, REPORT_STATUSES, MAX_REPORT_DETAILS } = require('../constants/reports');
const { notify } = require('../utils/notifications');

const getReportOptions = (req, res) => {
  res.set('Cache-Control', 'public, max-age=3600');
  return res.status(200).json({ success: true, reasons: REPORT_REASONS, statuses: REPORT_STATUSES, maxDetails: MAX_REPORT_DETAILS });
};

const resolveTarget = async (targetType, targetId) => {
  const id = String(targetId || '').trim();
  if (!id) return null;
  if (targetType === 'service') {
    const query = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { slug: id.toLowerCase() };
    const service = await Service.findOne(query).select('title technicianEmail').lean();
    if (!service) return null;
    const technician = await User.findOne({ email: service.technicianEmail, role: 'technician' }).select('name email').lean();
    if (!technician) return null;
    return { serviceId: service._id, serviceTitle: service.title, technician };
  }
  const technician = await User.findOne({ slug: id.toLowerCase(), role: 'technician' }).select('name email').lean();
  return technician ? { serviceId: null, serviceTitle: '', technician } : null;
};

const createReport = async (req, res) => {
  try {
    const { targetType, targetId, reason } = req.body;
    const details = typeof req.body.details === 'string' ? req.body.details.trim() : '';
    if (!REPORT_TARGETS.includes(targetType)) return res.status(400).json({ error: 'Choose what you are reporting' });
    if (!REPORT_REASONS.some((option) => option.value === reason)) return res.status(400).json({ error: 'Choose a reason from the list' });
    if (details.length > MAX_REPORT_DETAILS) return res.status(400).json({ error: `Keep the details under ${MAX_REPORT_DETAILS} characters` });
    if (reason === 'other' && details.length < 10) return res.status(400).json({ error: 'Tell us a little more about the problem' });

    const target = await resolveTarget(targetType, targetId);
    if (!target) return res.status(404).json({ error: 'We could not find what you are reporting' });
    if (target.technician.email === req.user.email) return res.status(400).json({ error: 'You cannot report your own listing' });

    const duplicate = await Report.exists({
      reporterEmail: req.user.email,
      technicianId: target.technician._id,
      serviceId: target.serviceId,
      status: 'open'
    });
    if (duplicate) return res.status(409).json({ error: 'You already have an open report about this. An admin will review it.' });

    const report = await Report.create({
      targetType,
      serviceId: target.serviceId,
      serviceTitle: target.serviceTitle,
      technicianId: target.technician._id,
      technicianName: target.technician.name,
      reason,
      details,
      reporterEmail: req.user.email,
      reporterName: req.user.name
    });
    return res.status(201).json({ success: true, message: 'Thanks. An admin will review your report.', report: { id: report._id, status: report.status } });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to send the report' });
  }
};

const getReportsForAdmin = async (req, res) => {
  try {
    const status = REPORT_STATUSES.some((option) => option.value === req.query.status) ? req.query.status : null;
    const [reports, counts] = await Promise.all([
      Report.find(status ? { status } : {}).sort({ createdAt: -1 }).limit(100).lean(),
      Report.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }])
    ]);
    const technicianIds = [...new Set(reports.map((report) => String(report.technicianId)))];
    const technicians = await User.find({ _id: { $in: technicianIds } }).select('slug').lean();
    const slugById = new Map(technicians.map((technician) => [String(technician._id), technician.slug]));
    return res.status(200).json({
      success: true,
      counts: Object.fromEntries(REPORT_STATUSES.map((option) => [option.value, counts.find((entry) => entry._id === option.value)?.count || 0])),
      reports: reports.map((report) => ({
        ...report,
        reasonLabel: REPORT_REASONS.find((option) => option.value === report.reason)?.label || report.reason,
        technicianSlug: slugById.get(String(report.technicianId)) || null
      }))
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load reports' });
  }
};

const updateReportStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const resolutionNote = typeof req.body.resolutionNote === 'string' ? req.body.resolutionNote.trim().slice(0, 500) : '';
    if (!['resolved', 'dismissed'].includes(status)) return res.status(400).json({ error: 'Mark the report as resolved or dismissed' });
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(404).json({ error: 'Report not found' });
    const report = await Report.findById(req.params.id);
    if (!report) return res.status(404).json({ error: 'Report not found' });
    report.status = status;
    report.resolutionNote = resolutionNote;
    report.resolvedAt = new Date();
    await report.save();
    await notify({
      to: report.reporterEmail,
      type: `report-${status}`,
      title: status === 'resolved' ? 'Your report was resolved' : 'Your report was reviewed',
      body: resolutionNote || `An admin reviewed your report about ${report.serviceTitle || report.technicianName}.`,
      link: ''
    });
    return res.status(200).json({ success: true, report });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update the report' });
  }
};

module.exports = { getReportOptions, createReport, getReportsForAdmin, updateReportStatus };
