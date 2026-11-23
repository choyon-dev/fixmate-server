const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const { notify } = require('../utils/notifications');

const getStripeInstance = () => {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) throw new Error('STRIPE_SECRET_KEY is not set');
  return require('stripe')(secretKey);
};

const getClientBaseUrl = (req) => {
  const envUrl = (process.env.CLIENT_URL || '').trim();
  if (envUrl && envUrl !== '/' && (envUrl.startsWith('http://') || envUrl.startsWith('https://'))) {
    return envUrl.replace(/\/+$/, '');
  }
  const origin = req?.headers?.origin || req?.headers?.referer;
  if (origin) {
    try {
      const parsed = new URL(origin);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return `${parsed.protocol}//${parsed.host}`;
      }
    } catch {}
  }
  if (envUrl && envUrl !== '/' && envUrl.includes('.')) {
    return `https://${envUrl.replace(/^\/+/, '').replace(/\/+$/, '')}`;
  }
  return 'https://fixmatelive.netlify.app';
};

const recordPayment = async (booking, { sessionId, transactionId, currency, changedBy }) => {
  const payment = await Payment.create({
    bookingId: booking._id,
    serviceTitle: booking.serviceTitle,
    customerName: booking.customerName,
    customerEmail: booking.customerEmail,
    technicianName: booking.technicianName,
    technicianEmail: booking.technicianEmail,
    amount: booking.finalAmount,
    currency: currency || 'usd',
    transactionId,
    stripeSessionId: sessionId,
    paymentStatus: 'paid',
    paidAt: new Date()
  });

  booking.paymentStatus = 'paid';
  booking.statusHistory.push({ status: 'paid', changedAt: new Date(), changedBy });
  await booking.save();
  await notify({
    to: booking.technicianEmail,
    type: 'booking-paid',
    title: 'Payment received',
    body: `${booking.customerName} paid $${booking.finalAmount} for ${booking.serviceTitle}.`,
    link: '/dashboard/technician/requests'
  });
  return payment;
};

const createCheckoutSession = async (req, res) => {
  try {
    const { bookingId } = req.body;

    if (!bookingId || !mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({ error: 'Valid booking identifier is required' });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    if (booking.customerEmail !== req.user.email) {
      return res.status(403).json({ error: 'Forbidden: You do not own this booking' });
    }

    if (booking.status !== 'completed') {
      return res.status(400).json({
        error: `Payment is only allowed for completed jobs. Current status: ${booking.status}`
      });
    }

    if (booking.paymentStatus === 'paid') {
      return res.status(400).json({ error: 'This booking has already been paid' });
    }

    const amountInCents = Math.round(booking.finalAmount * 100);

    let session;
    try {
      const baseUrl = getClientBaseUrl(req);
      const stripe = getStripeInstance();
      session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        mode: 'payment',
        line_items: [
          {
            price_data: {
              currency: 'usd',
              product_data: {
                name: booking.serviceTitle,
                description: `FixMate Repair: ${booking.category} (${booking.problemDescription.slice(0, 60)}...)`
              },
              unit_amount: amountInCents
            },
            quantity: 1
          }
        ],
        success_url: `${baseUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${baseUrl}/payment/cancel?booking_id=${booking._id}`,
        metadata: {
          bookingId: booking._id.toString(),
          customerEmail: booking.customerEmail,
          technicianEmail: booking.technicianEmail,
          serviceTitle: booking.serviceTitle
        }
      });
    } catch (stripeErr) {
      return res.status(502).json({ error: stripeErr.message || 'Payment provider is unavailable' });
    }

    return res.status(200).json({
      success: true,
      url: session.url,
      sessionId: session.id
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to create payment session' });
  }
};

const verifyPayment = async (req, res) => {
  try {
    const sessionId = req.query.session_id || req.query.sessionId || req.body?.sessionId || req.body?.session_id;

    if (!sessionId) {
      return res.status(400).json({ error: 'Session identifier is required' });
    }

    const existingPayment = await Payment.findOne({ stripeSessionId: sessionId });
    if (existingPayment) {
      return res.status(200).json({
        success: true,
        alreadyProcessed: true,
        payment: existingPayment
      });
    }

    let session;
    try {
      session = await getStripeInstance().checkout.sessions.retrieve(sessionId);
    } catch (stripeErr) {
      return res.status(400).json({ error: stripeErr.message || 'Failed to retrieve Stripe session' });
    }

    const isPaid = session.payment_status === 'paid';
    const bookingId = session.metadata?.bookingId;

    if (!isPaid || !bookingId || !mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({ error: 'Session is not paid or missing booking metadata' });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ error: 'Associated booking not found' });
    }

    if (booking.customerEmail !== req.user.email) {
      return res.status(403).json({ error: 'Forbidden: You do not own this booking' });
    }

    if (booking.paymentStatus === 'paid') {
      const payment = await Payment.findOne({ bookingId: booking._id, paymentStatus: 'paid' });
      return res.status(200).json({ success: true, alreadyProcessed: true, payment });
    }

    const payment = await recordPayment(booking, {
      sessionId,
      transactionId: session.payment_intent || `pi_${sessionId}`,
      currency: session.currency,
      changedBy: req.user.email
    });

    return res.status(200).json({
      success: true,
      message: 'Payment verified and recorded successfully',
      payment
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to verify payment' });
  }
};

const handleWebhook = async (req, res) => {
  const signature = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    return res.status(503).json({ error: 'Webhook is not configured' });
  }
  if (!signature || !Buffer.isBuffer(req.body)) {
    return res.status(400).json({ error: 'Missing Stripe signature' });
  }

  let event;
  try {
    event = getStripeInstance().webhooks.constructEvent(req.body, signature, webhookSecret);
  } catch (err) {
    return res.status(400).json({ error: `Webhook signature verification failed: ${err.message}` });
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const sessionId = session.id;

    try {
      const existingPayment = await Payment.findOne({ stripeSessionId: sessionId });
      if (existingPayment) {
        return res.status(200).json({ received: true, alreadyProcessed: true });
      }

      const bookingId = session.metadata?.bookingId;
      if (session.payment_status === 'paid' && bookingId && mongoose.Types.ObjectId.isValid(bookingId)) {
        const booking = await Booking.findById(bookingId);
        if (booking && booking.status === 'completed' && booking.paymentStatus !== 'paid') {
          await recordPayment(booking, {
            sessionId,
            transactionId: session.payment_intent || `pi_${sessionId}`,
            currency: session.currency,
            changedBy: 'stripe_webhook'
          });
        }
      }
    } catch (err) {
      return res.status(500).json({ error: err.message || 'Webhook processing failed' });
    }
  }

  return res.status(200).json({ received: true });
};

const getMyPayments = async (req, res) => {
  try {
    const payments = await Payment.find({ customerEmail: req.user.email }).sort({ paidAt: -1 });
    return res.status(200).json({ success: true, count: payments.length, payments });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch customer payments' });
  }
};

module.exports = {
  createCheckoutSession,
  verifyPayment,
  handleWebhook,
  getMyPayments
};
