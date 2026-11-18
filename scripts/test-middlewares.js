const express = require('express');
const cookieParser = require('cookie-parser');
const dotenv = require('dotenv');
const { generateToken } = require('../utils/jwt');
const { verifyToken, verifyCustomer, verifyTechnician, verifyAdmin } = require('../middlewares/auth');

dotenv.config();

const app = express();
app.use(express.json());
app.use(cookieParser());

app.get('/test/protected', verifyToken, (req, res) => {
  res.json({ message: 'authorized', user: req.user });
});

app.get('/test/customer', verifyToken, verifyCustomer, (req, res) => {
  res.json({ message: 'customer access', user: req.user });
});

app.get('/test/technician', verifyToken, verifyTechnician, (req, res) => {
  res.json({ message: 'technician access', user: req.user });
});

app.get('/test/admin', verifyToken, verifyAdmin, (req, res) => {
  res.json({ message: 'admin access', user: req.user });
});

const run = async () => {
  const server = app.listen(5003);
  const baseUrl = 'http://localhost:5003/test';

  try {
    const resNoToken = await fetch(`${baseUrl}/protected`);
    if (resNoToken.status !== 401) {
      throw new Error(`Expected 401 without token, got ${resNoToken.status}`);
    }

    const customerToken = generateToken({ id: '1', email: 'cust@test.com', role: 'customer', name: 'Cust' });
    const techToken = generateToken({ id: '2', email: 'tech@test.com', role: 'technician', name: 'Tech' });
    const adminToken = generateToken({ id: '3', email: 'admin@test.com', role: 'admin', name: 'Admin' });

    const resCustAuth = await fetch(`${baseUrl}/protected`, {
      headers: { Authorization: `Bearer ${customerToken}` }
    });
    if (resCustAuth.status !== 200) {
      throw new Error(`Expected 200 with valid token, got ${resCustAuth.status}`);
    }

    const resCustOnTech = await fetch(`${baseUrl}/technician`, {
      headers: { Authorization: `Bearer ${customerToken}` }
    });
    if (resCustOnTech.status !== 403) {
      throw new Error(`Expected 403 for customer on tech route, got ${resCustOnTech.status}`);
    }

    const resTechOnTech = await fetch(`${baseUrl}/technician`, {
      headers: { Authorization: `Bearer ${techToken}` }
    });
    if (resTechOnTech.status !== 200) {
      throw new Error(`Expected 200 for tech on tech route, got ${resTechOnTech.status}`);
    }

    const resTechOnAdmin = await fetch(`${baseUrl}/admin`, {
      headers: { Authorization: `Bearer ${techToken}` }
    });
    if (resTechOnAdmin.status !== 403) {
      throw new Error(`Expected 403 for tech on admin route, got ${resTechOnAdmin.status}`);
    }

    const resAdminOnAdmin = await fetch(`${baseUrl}/admin`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    if (resAdminOnAdmin.status !== 200) {
      throw new Error(`Expected 200 for admin on admin route, got ${resAdminOnAdmin.status}`);
    }

    process.stdout.write('Middleware RBAC security verification: 100% PASSED\n');
    server.close();
    process.exit(0);
  } catch (err) {
    server.close();
    process.stderr.write(`Middleware test failed: ${err.message}\n`);
    process.exit(1);
  }
};

run();
