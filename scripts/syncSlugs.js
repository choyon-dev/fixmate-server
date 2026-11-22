const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const Service = require('../models/Service');
const { slugify } = require('../utils/slug');

async function syncSlugs() {
  await mongoose.connect(process.env.MONGODB_URI);
  const services = await Service.find({});
  process.stdout.write(`Found ${services.length} services to sync slugs\n`);

  const slugMap = new Map();

  for (const s of services) {
    let baseSlug = slugify(s.title);
    let finalSlug = baseSlug;
    let counter = 1;

    while (slugMap.has(finalSlug)) {
      finalSlug = `${baseSlug}-${counter++}`;
    }
    slugMap.set(finalSlug, true);

    s.slug = finalSlug;
    await s.save();
    process.stdout.write(`Updated: "${s.title}" -> "${finalSlug}"\n`);
  }

  process.stdout.write('All service slugs synchronized successfully\n');
  await mongoose.disconnect();
}

syncSlugs().catch((err) => {
  console.error(err);
  process.exit(1);
});
