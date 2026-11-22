const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { generateToken, setAuthCookie, clearAuthCookie, verifyToken } = require('../utils/jwt');
const { ensureTechnicianSlug } = require('../utils/technicians');
const { describeAvailability } = require('../constants/availability');

const validatePassword = (password) => {
  if (!password || typeof password !== 'string') return false;
  if (password.length < 6) return false;
  if (!/[A-Z]/.test(password)) return false;
  if (!/[a-z]/.test(password)) return false;
  return true;
};

const register = async (req, res) => {
  try {
    const { name, email, password, role, phone, area, bio } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required' });
    }

    if (!validatePassword(password)) {
      return res.status(400).json({
        error: 'Password must be at least 6 characters and contain at least one uppercase and one lowercase letter'
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    const assignedRole = role === 'technician' ? 'technician' : 'customer';

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: assignedRole,
      phone: phone || '',
      area: area || '',
      bio: bio || ''
    });
    await ensureTechnicianSlug(user);

    const tokenPayload = {
      id: user._id.toString(),
      email: user.email,
      role: user.role,
      name: user.name
    };

    const token = generateToken(tokenPayload);
    setAuthCookie(res, token);

    return res.status(201).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        image: user.image,
        phone: user.phone,
        area: user.area,
        bio: user.bio,
        createdAt: user.createdAt
      }
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Registration failed' });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const tokenPayload = {
      id: user._id.toString(),
      email: user.email,
      role: user.role,
      name: user.name
    };

    const token = generateToken(tokenPayload);
    setAuthCookie(res, token);

    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        image: user.image,
        phone: user.phone,
        area: user.area,
        bio: user.bio,
        createdAt: user.createdAt
      }
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Login failed' });
  }
};

const logout = async (req, res) => {
  try {
    clearAuthCookie(res);
    return res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Logout failed' });
  }
};

const me = async (req, res) => {
  try {
    const token = req.cookies?.token || req.headers.authorization?.replace('Bearer ', '');
    if (!token) {
      return res.status(200).json({ success: true, user: null });
    }

    const decoded = verifyToken(token);
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ error: 'User no longer exists' });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        image: user.image,
        phone: user.phone,
        area: user.area,
        bio: user.bio,
        slug: user.slug,
        serviceAreas: user.serviceAreas,
        availability: describeAvailability(user.availability),
        verification: user.verification,
        createdAt: user.createdAt
      }
    });
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
};

module.exports = {
  register,
  login,
  logout,
  me
};
