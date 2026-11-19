const express = require('express');
const {
  createBooking,
  getMyBookings,
  getTechnicianBookings,
  getBookingById,
  cancelBooking,
  updateBookingStatus,
  submitReview,
  downloadInvoice
} = require('../controllers/bookingController');
const { verifyToken, verifyCustomer, verifyTechnician } = require('../middlewares/auth');

const router = express.Router();

router.post('/', verifyToken, verifyCustomer, createBooking);
router.get('/my', verifyToken, verifyCustomer, getMyBookings);
router.get('/technician', verifyToken, verifyTechnician, getTechnicianBookings);
router.get('/:id', verifyToken, getBookingById);
router.get('/:id/invoice', verifyToken, downloadInvoice);
router.patch('/:id/cancel', verifyToken, verifyCustomer, cancelBooking);
router.patch('/:id/status', verifyToken, verifyTechnician, updateBookingStatus);
router.post('/:id/review', verifyToken, verifyCustomer, submitReview);

module.exports = router;
