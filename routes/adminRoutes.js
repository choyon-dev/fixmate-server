const express = require('express');
const {
  getUsers,
  updateUserRole,
  updateTechnicianVerification,
  getAllServicesForAdmin,
  moderateService,
  getAdminStats,
  getAllBookingsForAdmin,
  getAllPaymentsForAdmin
} = require('../controllers/adminController');
const { verifyToken, verifyAdmin } = require('../middlewares/auth');
const { getReportsForAdmin, updateReportStatus } = require('../controllers/reportController');
const {
  getAdminCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getCategoryIcons
} = require('../controllers/categoryController');

const router = express.Router();

router.use(verifyToken, verifyAdmin);

router.get(['/stats', '/analytics'], getAdminStats);
router.get('/users', getUsers);
router.patch('/users/:id/role', updateUserRole);
router.patch('/users/:id/verification', updateTechnicianVerification);
router.get('/reports', getReportsForAdmin);
router.patch('/reports/:id', updateReportStatus);
router.get('/categories', getAdminCategories);
router.get('/categories/icons', getCategoryIcons);
router.post('/categories', createCategory);
router.patch('/categories/:slug', updateCategory);
router.delete('/categories/:slug', deleteCategory);
router.get('/services', getAllServicesForAdmin);
router.patch('/services/:id/approval', moderateService);
router.get('/bookings', getAllBookingsForAdmin);
router.get('/payments', getAllPaymentsForAdmin);

module.exports = router;
