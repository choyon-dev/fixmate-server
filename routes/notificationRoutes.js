const express = require('express');
const { getMyNotifications, markNotificationRead, markAllNotificationsRead } = require('../controllers/notificationController');
const { verifyToken } = require('../middlewares/auth');

const router = express.Router();

router.use(verifyToken);
router.get('/', getMyNotifications);
router.patch('/read-all', markAllNotificationsRead);
router.patch('/:id/read', markNotificationRead);

module.exports = router;
