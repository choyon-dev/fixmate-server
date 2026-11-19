const express = require('express');
const { getProfile, updateProfile, getTechnicianStats } = require('../controllers/userController');
const { verifyToken } = require('../middlewares/auth');

const router = express.Router();

router.get('/profile', verifyToken, getProfile);
router.patch('/profile', verifyToken, updateProfile);
router.get('/technicians/:id/stats', getTechnicianStats);

module.exports = router;
