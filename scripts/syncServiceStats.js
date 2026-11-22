const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.resolve(__dirname, '../.env'), quiet: true });

require('../models/Service');
require('../models/Booking');
const { syncAllServiceStats } = require('../utils/serviceStats');

const run = async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const { total, unparsed } = await syncAllServiceStats();
  process.stdout.write(`Synced ${total} services (${unparsed} durations could not be read)\n`);
  await mongoose.disconnect();
};

run().catch(async (err) => {
  process.stderr.write(`Sync failed: ${err.message}\n`);
  await mongoose.disconnect();
  process.exit(1);
});
