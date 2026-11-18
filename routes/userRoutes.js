const express = require('express');
const { getProfile, updateProfile } = require('../controllers/userController');
const { verifyToken } = require('../middlewares/auth');

const router = express.Router();

router.get('/profile', verifyToken, getProfile);
router.patch('/profile', verifyToken, updateProfile);

module.exports = router;
