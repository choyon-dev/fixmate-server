const mongoose = require('mongoose');

let transporter = null;

const mailTransport = () => {
  if (transporter !== null) return transporter;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    transporter = false;
    return transporter;
  }
  const nodemailer = require('nodemailer');
  const port = Number(SMTP_PORT || 587);
  transporter = nodemailer.createTransport({ host: SMTP_HOST, port, secure: port === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } });
  return transporter;
};

const absoluteLink = (link) => {
  if (!link) return '';
  const base = (process.env.CLIENT_URL || '').replace(/\/$/, '');
  return link.startsWith('http') ? link : `${base}${link}`;
};

const sendEmail = async ({ to, title, body, link }) => {
  const transport = mailTransport();
  if (!transport || process.env.NODE_ENV === 'test') return false;
  const url = absoluteLink(link);
  await transport.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject: `${title} | FixMate`,
    text: [body, url].filter(Boolean).join('\n\n')
  });
  return true;
};

const notify = async ({ to, type, title, body = '', link = '' }) => {
  if (!to) return null;
  try {
    const Notification = mongoose.model('Notification');
    const notification = await Notification.create({ recipientEmail: to, type, title, body, link });
    sendEmail({ to, title, body, link }).catch((err) => process.stderr.write(`Email to ${to} failed: ${err.message}\n`));
    return notification;
  } catch (err) {
    process.stderr.write(`Notification failed: ${err.message}\n`);
    return null;
  }
};

const BOOKING_STATUS_MESSAGES = {
  accepted: { title: 'Your repair request was accepted', body: (b) => `${b.technicianName} accepted your request for ${b.serviceTitle}.` },
  rejected: { title: 'Your repair request was declined', body: (b) => `${b.technicianName} can't take ${b.serviceTitle} this time. You can book another technician.` },
  'in-progress': { title: 'Your repair has started', body: (b) => `${b.technicianName} started work on ${b.serviceTitle}.` },
  completed: { title: 'Your repair is done', body: (b) => `${b.serviceTitle} is complete. The final price is $${b.finalAmount}. You can pay now.` }
};

const notifyBookingStatus = (booking) => {
  const message = BOOKING_STATUS_MESSAGES[booking.status];
  if (!message) return null;
  return notify({
    to: booking.customerEmail,
    type: `booking-${booking.status}`,
    title: message.title,
    body: message.body(booking),
    link: '/dashboard/customer/bookings'
  });
};

module.exports = { notify, notifyBookingStatus, sendEmail };
