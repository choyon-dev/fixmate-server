const dotenv = require('dotenv');
const mongoose = require('mongoose');
const express = require('express');
const cookieParser = require('cookie-parser');
const serviceRoutes = require('../routes/serviceRoutes');
const Service = require('../models/Service');
const { generateToken } = require('../utils/jwt');

dotenv.config();

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/services', serviceRoutes);

const run = async () => {
  let server;
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    process.stdout.write('Connected to MongoDB for service CRUD testing\n');

    server = app.listen(5004);
    const baseUrl = 'http://localhost:5004/api/services';

    const tech1Token = generateToken({
      id: 'tech_1',
      email: 'tech1@fixmate.test',
      role: 'technician',
      name: 'Tech One'
    });

    const tech2Token = generateToken({
      id: 'tech_2',
      email: 'tech2@fixmate.test',
      role: 'technician',
      name: 'Tech Two'
    });

    const custToken = generateToken({
      id: 'cust_1',
      email: 'cust1@fixmate.test',
      role: 'customer',
      name: 'Cust One'
    });

    const resCustCreate = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${custToken}`
      },
      body: JSON.stringify({
        title: 'Phone Repair',
        category: 'Smartphone',
        description: 'Screen fix',
        image: 'https://images.unsplash.com/test',
        basePrice: 40,
        estimatedDuration: '1 hr',
        serviceMode: 'Home Visit',
        serviceArea: 'Dhanmondi'
      })
    });
    if (resCustCreate.status !== 403) {
      throw new Error(`Expected 403 when customer creates service, got ${resCustCreate.status}`);
    }
    process.stdout.write('Customer blocked from service creation: PASSED\n');

    const resCreate = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tech1Token}`
      },
      body: JSON.stringify({
        title: 'iPhone Screen Replacement Pro',
        category: 'Smartphone',
        description: 'Original OLED screen replacement with 6 months warranty',
        image: 'https://images.unsplash.com/test-screen',
        basePrice: 85,
        estimatedDuration: '1 hour',
        serviceMode: 'Shop Drop-off',
        serviceArea: 'Gulshan, Dhaka'
      })
    });
    if (resCreate.status !== 201) {
      const errData = await resCreate.json();
      throw new Error(`Service creation failed: ${JSON.stringify(errData)}`);
    }
    const createData = await resCreate.json();
    const serviceId = createData.service._id;
    if (createData.service.approvalStatus !== 'pending' || !createData.service.isAvailable) {
      throw new Error('Default service status or availability incorrect');
    }
    process.stdout.write('Technician service creation with pending approval: PASSED\n');

    const resForeignEdit = await fetch(`${baseUrl}/${serviceId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tech2Token}`
      },
      body: JSON.stringify({ basePrice: 99 })
    });
    if (resForeignEdit.status !== 403) {
      throw new Error(`Expected 403 when non-owner edits service, got ${resForeignEdit.status}`);
    }
    process.stdout.write('Non-owner editing protection: PASSED\n');

    const resEdit = await fetch(`${baseUrl}/${serviceId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tech1Token}`
      },
      body: JSON.stringify({ basePrice: 95, estimatedDuration: '45 mins' })
    });
    if (resEdit.status !== 200) {
      throw new Error(`Owner service edit failed: ${resEdit.status}`);
    }
    const editData = await resEdit.json();
    if (editData.service.basePrice !== 95 || editData.service.approvalStatus !== 'pending') {
      throw new Error('Edit did not update fields or reset approval status to pending');
    }
    process.stdout.write('Owner service update and approval reset to pending: PASSED\n');

    const resToggle = await fetch(`${baseUrl}/${serviceId}/availability`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${tech1Token}` }
    });
    if (resToggle.status !== 200) {
      throw new Error(`Availability toggle failed: ${resToggle.status}`);
    }
    const toggleData = await resToggle.json();
    if (toggleData.isAvailable !== false) {
      throw new Error('Expected isAvailable to be false after toggle');
    }
    process.stdout.write('Availability toggle: PASSED\n');

    const resDelete = await fetch(`${baseUrl}/${serviceId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tech1Token}` }
    });
    if (resDelete.status !== 200) {
      throw new Error(`Service deletion failed: ${resDelete.status}`);
    }
    const deletedCheck = await Service.findById(serviceId);
    if (deletedCheck) {
      throw new Error('Service document still exists after deletion');
    }
    process.stdout.write('Service deletion: PASSED\n');

    server.close();
    await mongoose.disconnect();
    process.stdout.write('Service CRUD verification: 100% PASSED\n');
    process.exit(0);
  } catch (err) {
    process.stderr.write(`Service CRUD test error: ${err.message}\n`);
    if (server) server.close();
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    process.exit(1);
  }
};

run();
