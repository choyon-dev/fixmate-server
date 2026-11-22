const REPORT_REASONS = Object.freeze([
  { value: 'wrong-info', label: 'Wrong or misleading details' },
  { value: 'pricing', label: 'Unfair or hidden pricing' },
  { value: 'no-show', label: 'Technician did not show up' },
  { value: 'quality', label: 'Poor quality repair' },
  { value: 'behaviour', label: 'Rude or unsafe behaviour' },
  { value: 'other', label: 'Something else' }
]);

const REPORT_TARGETS = Object.freeze(['service', 'technician']);

const REPORT_STATUSES = Object.freeze([
  { value: 'open', label: 'Open' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'dismissed', label: 'Dismissed' }
]);

const MAX_REPORT_DETAILS = 1000;

module.exports = { REPORT_REASONS, REPORT_TARGETS, REPORT_STATUSES, MAX_REPORT_DETAILS };
