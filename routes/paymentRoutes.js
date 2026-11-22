const express = require('express');
const {
  createCheckoutSession,
  verifyPayment,
  getMyPayments
} = require('../controllers/paymentController');
const { verifyToken, verifyCustomer } = require('../middlewares/auth');

const router = express.Router();

router.post(['/create-checkout-session', '/checkout-session'], verifyToken, verifyCustomer, createCheckoutSession);
router.get('/verify', verifyToken, verifyCustomer, verifyPayment);
router.post('/verify', verifyToken, verifyCustomer, verifyPayment);
router.get('/my', verifyToken, verifyCustomer, getMyPayments);

module.exports = router;
