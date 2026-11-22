const img = (photoId) => `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=800&q=80`;

const extraTechnicians = [
  {
    name: 'Nusrat Jahan',
    email: 'tech.nusrat@fixmate.io',
    phone: '01555667788',
    area: 'Uttara & Bashundhara, Dhaka',
    bio: 'Appliance and electrical technician covering north Dhaka, focused on clean installs and same-day home visits.',
    image: ''
  }
];

const extraCustomers = [
  { name: 'Tahmid Hasan', email: 'cust.tahmid@fixmate.io', phone: '01722334455', area: 'Dhanmondi, Dhaka' },
  { name: 'Sadia Islam', email: 'cust.sadia@fixmate.io', phone: '01833445566', area: 'Gulshan, Dhaka' },
  { name: 'Arif Chowdhury', email: 'cust.arif@fixmate.io', phone: '01944556677', area: 'Uttara, Dhaka' }
];

const extraServices = [
  {
    title: 'Android Charging Port & Water Damage Repair',
    category: 'Smartphone',
    description: 'Charging port replacement, corrosion cleaning and board drying for phones that stopped charging or got wet.',
    image: img('photo-1639776739297-f7e1f21526f4'),
    basePrice: 40,
    estimatedDuration: '2-3 hours',
    serviceMode: 'Shop Drop-off',
    technicianEmail: 'tech.nusrat@fixmate.io'
  },
  {
    title: 'Smartphone Back Glass & Camera Lens Replacement',
    category: 'Smartphone',
    description: 'Replacement of shattered back glass and scratched or cracked rear camera lenses with sealed, dust-free fitting.',
    image: img('photo-1550041473-d296a3a8a18a'),
    basePrice: 55,
    estimatedDuration: '3-4 hours',
    serviceMode: 'Shop Drop-off',
    technicianEmail: 'tech.karim@fixmate.io'
  },
  {
    title: 'Laptop Keyboard & Trackpad Replacement',
    category: 'Laptop & PC',
    description: 'Replacement of dead keys, liquid-damaged keyboards and unresponsive trackpads with model-matched parts.',
    image: img('photo-1672211775632-bcb4b68eb2bd'),
    basePrice: 60,
    estimatedDuration: '1 day',
    serviceMode: 'Shop Drop-off',
    technicianEmail: 'tech.karim@fixmate.io'
  },
  {
    title: 'Laptop SSD Upgrade & Data Migration',
    category: 'Laptop & PC',
    description: 'Fitting a faster SSD and moving your files, apps and operating system across without losing data.',
    image: img('photo-1721333084062-71c1f242459a'),
    basePrice: 45,
    estimatedDuration: '1-2 hours',
    serviceMode: 'Home Visit',
    technicianEmail: 'tech.nusrat@fixmate.io'
  },
  {
    title: 'Split AC Outdoor Unit Fan Motor Replacement',
    category: 'AC',
    description: 'Diagnosis and replacement of a noisy or stalled outdoor fan motor and capacitor, with a full cooling test.',
    image: img('photo-1630169839507-fedc46615129'),
    basePrice: 90,
    estimatedDuration: '2-3 hours',
    serviceMode: 'Home Visit',
    technicianEmail: 'tech.rahim@fixmate.io'
  },
  {
    title: 'AC Installation & Relocation',
    category: 'AC',
    description: 'Mounting a new split AC or moving an existing one, including piping, vacuuming and gas pressure check.',
    image: img('photo-1780445392698-646b69b12dd5'),
    basePrice: 120,
    estimatedDuration: '5-6 hours',
    serviceMode: 'Home Visit',
    technicianEmail: 'tech.nusrat@fixmate.io'
  },
  {
    title: 'Refrigerator Gas Recharge & Leak Repair',
    category: 'Refrigerator',
    description: 'Finding and sealing refrigerant leaks, then recharging the gas so the fridge cools properly again.',
    image: img('photo-1585821570368-53a593a002be'),
    basePrice: 70,
    estimatedDuration: '2-3 hours',
    serviceMode: 'Home Visit',
    technicianEmail: 'tech.nusrat@fixmate.io'
  },
  {
    title: 'Fridge Door Gasket & Hinge Replacement',
    category: 'Refrigerator',
    description: 'Replacing torn door seals and sagging hinges so the door closes tight and stops leaking cold air.',
    image: img('photo-1643705314142-6f072c3d48fa'),
    basePrice: 35,
    estimatedDuration: '1 hour',
    serviceMode: 'Home Visit',
    technicianEmail: 'tech.rahim@fixmate.io'
  },
  {
    title: 'TV Wall Mounting & Cable Concealment',
    category: 'TV',
    description: 'Secure wall mounting for TVs up to 85 inches with level alignment and hidden cable routing.',
    image: img('photo-1738168259543-d0c58e2b91ed'),
    basePrice: 30,
    estimatedDuration: '1-2 hours',
    serviceMode: 'Home Visit',
    technicianEmail: 'tech.nusrat@fixmate.io'
  },
  {
    title: 'LED TV Power Board Repair',
    category: 'TV',
    description: 'Component-level repair of power boards for TVs that will not turn on, click repeatedly or shut off.',
    image: img('photo-1697457053997-555dfc117cf1'),
    basePrice: 65,
    estimatedDuration: '2 days',
    serviceMode: 'Shop Drop-off',
    technicianEmail: 'tech.karim@fixmate.io'
  },
  {
    title: 'Washing Machine Drum & Motor Belt Repair',
    category: 'Washing Machine',
    description: 'Fixing drums that will not spin, replacing worn motor belts and checking the motor and pulley.',
    image: img('photo-1628843226223-989e20810393'),
    basePrice: 60,
    estimatedDuration: '2-3 hours',
    serviceMode: 'Home Visit',
    technicianEmail: 'tech.nusrat@fixmate.io'
  },
  {
    title: 'Washer Deep Descaling & Filter Cleaning',
    category: 'Washing Machine',
    description: 'Removing scale, lint and odour build-up from the drum, pump filter and detergent drawer.',
    image: img('photo-1587785580224-ff32e30978de'),
    basePrice: 25,
    estimatedDuration: '1 hour',
    serviceMode: 'Home Visit',
    technicianEmail: 'tech.rahim@fixmate.io'
  },
  {
    title: 'Switch, Socket & Light Fixture Installation',
    category: 'Electrical',
    description: 'Installing or replacing switches, sockets, ceiling lights and fans with safe, tested connections.',
    image: img('photo-1687819280272-95f9d2a3cdab'),
    basePrice: 20,
    estimatedDuration: '1-2 hours',
    serviceMode: 'Home Visit',
    technicianEmail: 'tech.nusrat@fixmate.io'
  },
  {
    title: 'Full House Rewiring & New Circuit Setup',
    category: 'Electrical',
    description: 'Replacing old wiring, adding new circuits and sockets, and leaving a labelled, tested distribution board.',
    image: img('photo-1751486289947-4f5f5961b3aa'),
    basePrice: 250,
    estimatedDuration: '2 days',
    serviceMode: 'Home Visit',
    technicianEmail: 'tech.rahim@fixmate.io'
  }
];

const reviewedJobs = [
  { key: 'r01', serviceTitle: 'iPhone OLED Screen & Digitizer Replacement', customerEmail: 'cust.tahmid@fixmate.io', rating: 5, comment: 'Screen looks brand new and True Tone still works. Done in about an hour.', daysAgo: 21 },
  { key: 'r02', serviceTitle: 'iPhone OLED Screen & Digitizer Replacement', customerEmail: 'cust.sadia@fixmate.io', rating: 4, comment: 'Good repair, had to wait a little at the shop.', daysAgo: 12 },
  { key: 'r03', serviceTitle: 'Split Inverter AC Jet Wash & Deep Servicing', customerEmail: 'cust.arif@fixmate.io', rating: 5, comment: 'Cooling is much stronger and the smell is gone. Very tidy work.', daysAgo: 18 },
  { key: 'r04', serviceTitle: 'Front-Loading Washing Machine Bearing Replacement', customerEmail: 'cust.tahmid@fixmate.io', rating: 4, comment: 'The loud spinning noise is fixed. Took a bit longer than quoted.', daysAgo: 15 },
  { key: 'r05', serviceTitle: 'Laptop Keyboard & Trackpad Replacement', customerEmail: 'cust.sadia@fixmate.io', rating: 3, comment: 'Keys work now but one key feels slightly different.', daysAgo: 9 },
  { key: 'r06', serviceTitle: 'Refrigerator Gas Recharge & Leak Repair', customerEmail: 'cust.arif@fixmate.io', rating: 5, comment: 'Found the leak quickly and the fridge is cold again the same evening.', daysAgo: 7 },
  { key: 'r07', serviceTitle: 'TV Wall Mounting & Cable Concealment', customerEmail: 'cust.tahmid@fixmate.io', rating: 5, comment: 'Perfectly level and no cables showing.', daysAgo: 6 },
  { key: 'r08', serviceTitle: 'Distribution Board Circuit Breaker & Safety Upgradation', customerEmail: 'cust.sadia@fixmate.io', rating: 4, comment: 'Clear explanation of what was replaced and why.', daysAgo: 25 },
  { key: 'r09', serviceTitle: 'Android Charging Port & Water Damage Repair', customerEmail: 'cust.arif@fixmate.io', rating: 3, comment: 'Charging works again, battery drains a bit faster than before.', daysAgo: 5 },
  { key: 'r10', serviceTitle: 'Switch, Socket & Light Fixture Installation', customerEmail: 'cust.sadia@fixmate.io', rating: 5, comment: 'Quick, careful and cleaned up after.', daysAgo: 4 },
  { key: 'r11', serviceTitle: 'MacBook & Windows Laptop Thermal Overhaul', customerEmail: 'cust.tahmid@fixmate.io', rating: 4, comment: 'Fan noise is way down and it no longer throttles.', daysAgo: 11 },
  { key: 'r12', serviceTitle: 'Washer Deep Descaling & Filter Cleaning', customerEmail: 'cust.arif@fixmate.io', rating: 4, comment: 'Smell is gone and the filter was full of lint.', daysAgo: 3 }
];

const DAY = 24 * 60 * 60 * 1000;

const addCatalogExtras = async ({ User, Service, Booking, Payment, techPassword, custPassword, log = () => {} }) => {
  const summary = { users: 0, services: 0, reviewedJobs: 0 };

  for (const tech of extraTechnicians) {
    if (!(await User.exists({ email: tech.email }))) {
      await User.create({ ...tech, role: 'technician', password: techPassword });
      summary.users += 1;
    }
  }
  for (const customer of extraCustomers) {
    if (!(await User.exists({ email: customer.email }))) {
      await User.create({ ...customer, role: 'customer', password: custPassword, bio: 'Verified customer on FixMate.', image: '' });
      summary.users += 1;
    }
  }

  const technicians = new Map((await User.find({ role: 'technician' }).lean()).map((user) => [user.email, user]));
  for (const service of extraServices) {
    if (await Service.exists({ title: service.title })) continue;
    const tech = technicians.get(service.technicianEmail);
    if (!tech) throw new Error(`Technician ${service.technicianEmail} is missing`);
    await Service.create({
      ...service,
      serviceArea: tech.area,
      technicianName: tech.name,
      approvalStatus: 'approved',
      isAvailable: true
    });
    summary.services += 1;
  }

  for (const job of reviewedJobs) {
    const sessionId = `cs_catalog_${job.key}`;
    if (await Payment.exists({ stripeSessionId: sessionId })) continue;
    const service = await Service.findOne({ title: job.serviceTitle }).lean();
    const customer = await User.findOne({ email: job.customerEmail }).lean();
    if (!service || !customer) throw new Error(`Missing data for reviewed job ${job.key}`);

    const requestedAt = Date.now() - job.daysAgo * DAY;
    const booking = await Booking.create({
      serviceId: service._id,
      serviceTitle: service.title,
      serviceImage: service.image,
      category: service.category,
      basePrice: service.basePrice,
      technicianName: service.technicianName,
      technicianEmail: service.technicianEmail,
      customerName: customer.name,
      customerEmail: customer.email,
      customerPhone: customer.phone,
      address: `${customer.area}`,
      preferredDate: new Date(requestedAt + DAY),
      problemDescription: `Booked ${service.title.toLowerCase()} after the device stopped working properly at home.`,
      status: 'completed',
      finalAmount: service.basePrice,
      paymentStatus: 'paid',
      statusHistory: [
        { status: 'requested', changedAt: new Date(requestedAt), changedBy: customer.email },
        { status: 'accepted', changedAt: new Date(requestedAt + 2 * 3600000), changedBy: service.technicianEmail },
        { status: 'in-progress', changedAt: new Date(requestedAt + DAY), changedBy: service.technicianEmail },
        { status: 'completed', changedAt: new Date(requestedAt + DAY + 4 * 3600000), changedBy: service.technicianEmail }
      ],
      review: { rating: job.rating, comment: job.comment, createdAt: new Date(requestedAt + 2 * DAY) }
    });
    await Payment.create({
      bookingId: booking._id,
      serviceTitle: service.title,
      customerName: customer.name,
      customerEmail: customer.email,
      technicianName: service.technicianName,
      technicianEmail: service.technicianEmail,
      amount: service.basePrice,
      currency: 'usd',
      transactionId: `pi_catalog_${job.key}`,
      stripeSessionId: sessionId,
      paymentStatus: 'paid',
      paidAt: new Date(requestedAt + DAY + 5 * 3600000)
    });
    summary.reviewedJobs += 1;
  }

  log(`Catalog extras added: ${summary.users} users, ${summary.services} services, ${summary.reviewedJobs} reviewed jobs\n`);
  return summary;
};

module.exports = { addCatalogExtras, extraServices, extraTechnicians, extraCustomers, reviewedJobs };
