const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const dotenv = require('dotenv');
const helmet = require('helmet');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const mongoose = require('mongoose');

const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const serviceRoutes = require('./routes/serviceRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const { handleWebhook } = require('./controllers/paymentController');
const { runMigrations } = require('./utils/migrations');
const { verifyToken: decodeJwt } = require('./utils/jwt');
const adminRoutes = require('./routes/adminRoutes');
const userRoutes = require('./routes/userRoutes');
const statsRoutes = require('./routes/statsRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const technicianRoutes = require('./routes/technicianRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const reportRoutes = require('./routes/reportRoutes');
const areaRoutes = require('./routes/areaRoutes');

const User = require('./models/User');
const Service = require('./models/Service');
const Booking = require('./models/Booking');
const Payment = require('./models/Payment');

dotenv.config();

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5000;

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:3000')
  .split(',')
  .map((url) => url.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (
        allowedOrigins.includes(origin) ||
        origin.startsWith('http://localhost:') ||
        origin.startsWith('http://127.0.0.1:')
      ) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

const PUBLIC_READ_PATH = /^\/(services|categories|technicians|areas|reports\/options|stats\/public|health)(\/|$)/;
const isTestRun = () => process.env.NODE_ENV === 'test';

const requesterKey = (req) => {
  const token = req.cookies?.token || req.headers.authorization?.replace('Bearer ', '');
  if (token) {
    try {
      return `user:${decodeJwt(token).id}`;
    } catch {
      return `ip:${ipKeyGenerator(req.ip)}`;
    }
  }
  return `ip:${ipKeyGenerator(req.ip)}`;
};

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: requesterKey,
  skip: (req) => isTestRun() || (req.method === 'GET' && PUBLIC_READ_PATH.test(req.path)),
  message: { error: 'Too many requests, please try again in 15 minutes' }
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    return email ? `email:${email}` : `ip:${ipKeyGenerator(req.ip)}`;
  },
  skip: isTestRun,
  skipSuccessfulRequests: true,
  message: { error: 'Too many failed sign in attempts for this account, please try again in 15 minutes' }
});

app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), handleWebhook);

app.use(express.json());
app.use(cookieParser());

app.use('/api', apiLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

app.use('/api/auth', authRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/users', userRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/technicians', technicianRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/areas', areaRoutes);

app.get('/', (req, res) => {
  res.status(200).json({
    name: 'FixMate API',
    status: 'online',
    version: '1.0.0'
  });
});

app.get('/api/health', async (req, res) => {
  try {
    const isDbConnected = mongoose.connection.readyState === 1;
    let pingLatency = null;
    if (isDbConnected && mongoose.connection.db) {
      const startPing = Date.now();
      await mongoose.connection.db.admin().ping();
      pingLatency = Date.now() - startPing;
    }

    const uptimeSeconds = Math.floor(process.uptime());
    const hours = Math.floor(uptimeSeconds / 3600);
    const minutes = Math.floor((uptimeSeconds % 3600) / 60);
    const seconds = uptimeSeconds % 60;
    const uptimeFormatted = `${hours}h ${minutes}m ${seconds}s`;

    const mem = process.memoryUsage();
    const memory = {
      rss: `${Math.round(mem.rss / 1024 / 1024)} MB`,
      heapTotal: `${Math.round(mem.heapTotal / 1024 / 1024)} MB`,
      heapUsed: `${Math.round(mem.heapUsed / 1024 / 1024)} MB`
    };

    let counts = { users: 0, services: 0, bookings: 0, payments: 0 };
    if (isDbConnected) {
      const [u, s, b, p] = await Promise.all([
        User.countDocuments().catch(() => 0),
        Service.countDocuments().catch(() => 0),
        Booking.countDocuments().catch(() => 0),
        Payment.countDocuments().catch(() => 0)
      ]);
      counts = { users: u, services: s, bookings: b, payments: p };
    }

    return res.status(200).json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: uptimeFormatted,
      uptimeSeconds,
      database: {
        status: isDbConnected ? 'connected' : 'disconnected',
        pingMs: pingLatency
      },
      collections: counts,
      memory,
      environment: process.env.NODE_ENV || 'development',
      nodeVersion: process.version
    });
  } catch (err) {
    return res.status(500).json({
      status: 'unhealthy',
      error: err.message
    });
  }
});

app.use((req, res) => {
  res.status(404).json({
    error: 'Route not found'
  });
});

app.use((err, req, res, next) => {
  const statusCode = err.status || 500;
  res.status(statusCode).json({
    error: err.message || 'Internal server error'
  });
});

if (process.env.NODE_ENV !== 'test') {
  connectDB()
    .then(() =>
      runMigrations()
        .then((applied) => {
          if (applied.length) process.stdout.write(`Applied migrations: ${applied.join(', ')}\n`);
        })
        .catch((err) => process.stderr.write(`Migrations failed: ${err.message}\n`))
    )
    .then(() => {
      app.listen(PORT, '0.0.0.0', () => {
        process.stdout.write(`FixMate API server running on port ${PORT}\n`);
      });
    });
}

module.exports = app;
