const express = require('express');
const {
  createCheckoutSession,
  verifyPayment,
  handleWebhook,
  getMyPayments
} = require('../controllers/paymentController');
const { verifyToken, verifyCustomer } = require('../middlewares/auth');

const router = express.Router();

router.post('/webhook', express.raw({ type: 'application/json' }), handleWebhook);
router.post('/create-checkout-session', verifyToken, verifyCustomer, createCheckoutSession);
router.get('/verify', verifyToken, verifyCustomer, verifyPayment);
router.get('/my', verifyToken, verifyCustomer, getMyPayments);

module.exports = router;
