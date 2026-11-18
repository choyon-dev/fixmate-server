const dotenv = require('dotenv');
const mongoose = require('mongoose');
const express = require('express');
const cookieParser = require('cookie-parser');
const serviceRoutes = require('../routes/serviceRoutes');
const Service = require('../models/Service');

dotenv.config();

const app = express();
app.use(express.json());
app.use(cookieParser());
app.use('/api/services', serviceRoutes);

const run = async () => {
  let server;
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    process.stdout.write('Connected to MongoDB for search/filter testing\n');

    server = app.listen(5005);
    const baseUrl = 'http://localhost:5005/api/services';

    const testTag = `tag_${Date.now()}`;

    const createdServices = await Service.insertMany([
      {
        title: `iPhone Screen Replacement ${testTag}`,
        category: 'Smartphone',
        description: 'Original screen fix',
        image: 'https://images.unsplash.com/test1',
        basePrice: 50,
        estimatedDuration: '1 hr',
        serviceMode: 'Home Visit',
        serviceArea: 'Dhanmondi',
        technicianName: 'Tech Filter',
        technicianEmail: 'techfilter@test.com',
        approvalStatus: 'approved',
        isAvailable: true
      },
      {
        title: `Samsung Ultra Display ${testTag}`,
        category: 'Smartphone',
        description: 'Display repair',
        image: 'https://images.unsplash.com/test2',
        basePrice: 120,
        estimatedDuration: '2 hrs',
        serviceMode: 'Shop Drop-off',
        serviceArea: 'Banani',
        technicianName: 'Tech Filter',
        technicianEmail: 'techfilter@test.com',
        approvalStatus: 'approved',
        isAvailable: true
      },
      {
        title: `Split AC Deep Clean ${testTag}`,
        category: 'AC',
        description: 'Full AC cleaning',
        image: 'https://images.unsplash.com/test3',
        basePrice: 40,
        estimatedDuration: '2 hrs',
        serviceMode: 'Home Visit',
        serviceArea: 'Gulshan',
        technicianName: 'Tech Filter',
        technicianEmail: 'techfilter@test.com',
        approvalStatus: 'approved',
        isAvailable: true
      },
      {
        title: `Inverter AC Gas Charge ${testTag}`,
        category: 'AC',
        description: 'Gas refill service',
        image: 'https://images.unsplash.com/test4',
        basePrice: 90,
        estimatedDuration: '1 hr',
        serviceMode: 'Home Visit',
        serviceArea: 'Mirpur',
        technicianName: 'Tech Filter',
        technicianEmail: 'techfilter@test.com',
        approvalStatus: 'approved',
        isAvailable: true
      }
    ]);

    const resCategory = await fetch(`${baseUrl}?category=AC&search=${testTag}`);
    const dataCategory = await resCategory.json();
    if (dataCategory.count !== 2) {
      throw new Error(`Expected 2 AC services, got ${dataCategory.count}`);
    }
    process.stdout.write('Category filter: PASSED\n');

    const resMode = await fetch(`${baseUrl}?serviceMode=Shop%20Drop-off&search=${testTag}`);
    const dataMode = await resMode.json();
    if (dataMode.count !== 1) {
      throw new Error(`Expected 1 Shop Drop-off service, got ${dataMode.count}`);
    }
    process.stdout.write('Service mode filter: PASSED\n');

    const resSearch = await fetch(`${baseUrl}?search=Clean%20${testTag}`);
    const dataSearch = await resSearch.json();
    if (dataSearch.count !== 1) {
      throw new Error(`Expected 1 result for search Clean, got ${dataSearch.count}`);
    }
    process.stdout.write('Server-side search: PASSED\n');

    const resSortAsc = await fetch(`${baseUrl}?search=${testTag}&sort=price_asc`);
    const dataSortAsc = await resSortAsc.json();
    if (dataSortAsc.services[0].basePrice !== 40 || dataSortAsc.services[3].basePrice !== 120) {
      throw new Error('Price ascending sort failed');
    }
    process.stdout.write('Price ascending sort: PASSED\n');

    const resSortDesc = await fetch(`${baseUrl}?search=${testTag}&sort=price_desc`);
    const dataSortDesc = await resSortDesc.json();
    if (dataSortDesc.services[0].basePrice !== 120 || dataSortDesc.services[3].basePrice !== 40) {
      throw new Error('Price descending sort failed');
    }
    process.stdout.write('Price descending sort: PASSED\n');

    const resPage = await fetch(`${baseUrl}?search=${testTag}&page=1&limit=2`);
    const dataPage = await resPage.json();
    if (dataPage.count !== 2 || dataPage.total !== 4 || dataPage.totalPages !== 2) {
      throw new Error('Server-side pagination metadata failed');
    }
    process.stdout.write('Server-side pagination: PASSED\n');

    const ids = createdServices.map((s) => s._id);
    await Service.deleteMany({ _id: { $in: ids } });
    process.stdout.write('Test services cleaned up successfully\n');

    server.close();
    await mongoose.disconnect();
    process.stdout.write('Challenge 1 Server-side search, filter, and sort: 100% PASSED\n');
    process.exit(0);
  } catch (err) {
    process.stderr.write(`Filter test error: ${err.message}\n`);
    if (server) server.close();
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    process.exit(1);
  }
};

run();
