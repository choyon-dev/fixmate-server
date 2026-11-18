const express = require('express');
const {
  getUsers,
  updateUserRole,
  getAllServicesForAdmin,
  moderateService
} = require('../controllers/adminController');
const { verifyToken, verifyAdmin } = require('../middlewares/auth');

const router = express.Router();

router.use(verifyToken, verifyAdmin);

router.get('/users', getUsers);
router.patch('/users/:id/role', updateUserRole);
router.get('/services', getAllServicesForAdmin);
router.patch('/services/:id/approval', moderateService);

module.exports = router;
