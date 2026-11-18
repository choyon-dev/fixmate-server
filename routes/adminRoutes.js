const express = require('express');
const {
  getUsers,
  updateUserRole,
  getAllServicesForAdmin,
  moderateService,
  getAdminStats,
  getAllBookingsForAdmin,
  getAllPaymentsForAdmin
} = require('../controllers/adminController');
const { verifyToken, verifyAdmin } = require('../middlewares/auth');

const router = express.Router();

router.use(verifyToken, verifyAdmin);

router.get('/stats', getAdminStats);
router.get('/users', getUsers);
router.patch('/users/:id/role', updateUserRole);
router.get('/services', getAllServicesForAdmin);
router.patch('/services/:id/approval', moderateService);
router.get('/bookings', getAllBookingsForAdmin);
router.get('/payments', getAllPaymentsForAdmin);

module.exports = router;
