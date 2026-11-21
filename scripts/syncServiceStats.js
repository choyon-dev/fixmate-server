const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.resolve(__dirname, '../.env'), quiet: true });

const Service = require('../models/Service');
require('../models/Booking');
const { parseDurationText, refreshServiceRating } = require('../utils/serviceStats');

const run = async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  const services = await Service.find({}).select('_id title estimatedDuration');
  let unparsed = 0;
  for (const service of services) {
    const duration = parseDurationText(service.estimatedDuration);
    if (!duration) unparsed += 1;
    await Service.updateOne(
      { _id: service._id },
      { $set: duration || { durationMinHours: null, durationMaxHours: null } }
    );
    await refreshServiceRating(service._id);
  }
  process.stdout.write(`Synced ${services.length} services (${unparsed} durations could not be read)\n`);
  await mongoose.disconnect();
};

run().catch(async (err) => {
  process.stderr.write(`Sync failed: ${err.message}\n`);
  await mongoose.disconnect();
  process.exit(1);
});
