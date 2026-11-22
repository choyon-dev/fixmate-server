const { verifyToken: decodeJwt } = require('../utils/jwt');
const User = require('../models/User');

const verifyToken = async (req, res, next) => {
  const token = req.cookies?.token || req.headers.authorization?.replace('Bearer ', '');
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  let decoded;
  try {
    decoded = decodeJwt(token);
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token' });
  }

  try {
    const user = await User.findById(decoded.id).select('email role name').lean();
    if (!user) {
      return res.status(401).json({ error: 'This account no longer exists' });
    }
    req.user = { id: user._id.toString(), email: user.email, role: user.role, name: user.name };
    return next();
  } catch (err) {
    return next(err);
  }
};

const verifyCustomer = (req, res, next) => {
  if (!req.user || req.user.role !== 'customer') {
    return res.status(403).json({ error: 'Customer access required' });
  }
  next();
};

const verifyTechnician = (req, res, next) => {
  if (!req.user || req.user.role !== 'technician') {
    return res.status(403).json({ error: 'Technician access required' });
  }
  next();
};

const verifyAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  next();
};

module.exports = {
  verifyToken,
  verifyCustomer,
  verifyTechnician,
  verifyAdmin
};
