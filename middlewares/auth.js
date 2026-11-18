const { verifyToken: decodeJwt } = require('../utils/jwt');

const verifyToken = (req, res, next) => {
  try {
    const token = req.cookies?.token || req.headers.authorization?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const decoded = decodeJwt(token);
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token' });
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
