const express = require('express');
const { createCheckoutSession } = require('../controllers/paymentController');
const { verifyToken, verifyCustomer } = require('../middlewares/auth');

const router = express.Router();

router.post('/create-checkout-session', verifyToken, verifyCustomer, createCheckoutSession);

module.exports = router;
