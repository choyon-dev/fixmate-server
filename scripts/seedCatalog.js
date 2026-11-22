const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

dotenv.config({ path: path.resolve(__dirname, '../.env'), quiet: true });

const User = require('../models/User');
const Service = require('../models/Service');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const { addCatalogExtras } = require('./data/catalogExtras');
const { syncAllServiceStats } = require('../utils/serviceStats');
const { runMigrations } = require('../utils/migrations');

const run = async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const techPassword = await bcrypt.hash('Tech@123456', 10);
  const custPassword = await bcrypt.hash('Cust@123456', 10);
  await addCatalogExtras({
    User,
    Service,
    Booking,
    Payment,
    techPassword,
    custPassword,
    log: (line) => process.stdout.write(line)
  });

  const { total } = await syncAllServiceStats();
  await runMigrations({ force: true });
  process.stdout.write(`Ratings and durations synced for ${total} services\n`);
  await mongoose.disconnect();
};

run().catch(async (err) => {
  process.stderr.write(`Catalog seeding failed: ${err.message}\n`);
  await mongoose.disconnect();
  process.exit(1);
});
