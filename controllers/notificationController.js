const mongoose = require('mongoose');
const Notification = require('../models/Notification');

const NOTIFICATION_LIMIT = 20;

const getMyNotifications = async (req, res) => {
  try {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ recipientEmail: req.user.email }).sort({ createdAt: -1 }).limit(NOTIFICATION_LIMIT).lean(),
      Notification.countDocuments({ recipientEmail: req.user.email, readAt: null })
    ]);
    return res.status(200).json({ success: true, unreadCount, notifications });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load notifications' });
  }
};

const markNotificationRead = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    const result = await Notification.updateOne(
      { _id: req.params.id, recipientEmail: req.user.email, readAt: null },
      { $set: { readAt: new Date() } }
    );
    if (result.matchedCount === 0 && !(await Notification.exists({ _id: req.params.id, recipientEmail: req.user.email }))) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    return res.status(200).json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update the notification' });
  }
};

const markAllNotificationsRead = async (req, res) => {
  try {
    await Notification.updateMany({ recipientEmail: req.user.email, readAt: null }, { $set: { readAt: new Date() } });
    return res.status(200).json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update notifications' });
  }
};

module.exports = { getMyNotifications, markNotificationRead, markAllNotificationsRead };
