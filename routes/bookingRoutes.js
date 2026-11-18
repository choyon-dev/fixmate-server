const express = require('express');
const {
  createBooking,
  getMyBookings,
  getBookingById
} = require('../controllers/bookingController');
const { verifyToken, verifyCustomer } = require('../middlewares/auth');

const router = express.Router();

router.post('/', verifyToken, verifyCustomer, createBooking);
router.get('/my', verifyToken, verifyCustomer, getMyBookings);
router.get('/:id', verifyToken, getBookingById);

module.exports = router;
