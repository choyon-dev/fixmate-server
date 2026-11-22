const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const User = require('../models/User');
const Service = require('../models/Service');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const { addCatalogExtras } = require('./data/catalogExtras');
const { syncAllServiceStats } = require('../utils/serviceStats');
const { runMigrations } = require('../utils/migrations');
const { slugify } = require('../utils/slug');

const seedData = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    process.stdout.write('Connected to MongoDB Atlas for database seeding\n');

    await Promise.all([
      User.deleteMany({}),
      Service.deleteMany({}),
      Booking.deleteMany({}),
      Payment.deleteMany({})
    ]);
    process.stdout.write('Existing collections cleared\n');

    const adminPassword = await bcrypt.hash('Admin@123456', 10);
    const techPassword = await bcrypt.hash('Tech@123456', 10);
    const custPassword = await bcrypt.hash('Cust@123456', 10);

    const users = await User.insertMany([
      {
        name: 'System Administrator',
        email: 'admin@fixmate.io',
        password: adminPassword,
        role: 'admin',
        phone: '01700000001',
        area: 'Corporate HQ, Dhaka',
        bio: 'FixMate platform director and operations administrator.',
        image: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=250&q=80'
      },
      {
        name: 'Rahim Ahmed',
        email: 'tech.rahim@fixmate.io',
        password: techPassword,
        role: 'technician',
        phone: '01712345678',
        area: 'Mirpur & Dhanmondi, Dhaka',
        bio: 'Certified specialist in home appliances and HVAC servicing with 7+ years of field experience.',
        image: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=250&q=80'
      },
      {
        name: 'Karim Ullah',
        email: 'tech.karim@fixmate.io',
        password: techPassword,
        role: 'technician',
        phone: '01898765432',
        area: 'Gulshan & Banani, Dhaka',
        bio: 'Master micro-electronics engineer specializing in smartphones, laptops, and chip-level motherboard restoration.',
        image: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=250&q=80'
      },
      {
        name: 'Fajle Rabbi Choyon',
        email: 'customer@fixmate.io',
        password: custPassword,
        role: 'customer',
        phone: '01611223344',
        area: 'Uttara, Dhaka',
        bio: 'Verified customer on FixMate.',
        image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80'
      }
    ]);

    const adminUser = users[0];
    const techRahim = users[1];
    const techKarim = users[2];
    const customerUser = users[3];

    const services = await Service.insertMany([
      {
        title: 'iPhone OLED Screen & Digitizer Replacement',
        category: 'Smartphone',
        description: 'Complete replacement of cracked or malfunctioning iPhone screens using factory-grade OLED panels with TrueTone restoration and 6-month replacement warranty.',
        image: 'https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?auto=format&fit=crop&w=800&q=80',
        basePrice: 75,
        estimatedDuration: '1-2 hours',
        serviceMode: 'Shop Drop-off',
        serviceArea: techKarim.area,
        technicianName: techKarim.name,
        technicianEmail: techKarim.email,
        approvalStatus: 'approved',
        isAvailable: true
      },
      {
        title: 'Samsung Galaxy High-Capacity Battery Replacement',
        category: 'Smartphone',
        description: 'Safe on-site battery replacement for drained or swelling Samsung Galaxy batteries, complete with adhesive resealing and thermal safety testing.',
        image: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=800&q=80',
        basePrice: 45,
        estimatedDuration: '1 hour',
        serviceMode: 'Home Visit',
        serviceArea: techKarim.area,
        technicianName: techKarim.name,
        technicianEmail: techKarim.email,
        approvalStatus: 'approved',
        isAvailable: true
      },
      {
        title: 'MacBook & Windows Laptop Thermal Overhaul',
        category: 'Laptop & PC',
        description: 'Deep ultrasonic fan cleaning, dust removal, heat sink de-oxidation, and application of premium Arctic MX-4 thermal paste to restore peak processor cooling.',
        image: 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=800&q=80',
        basePrice: 35,
        estimatedDuration: '2 hours',
        serviceMode: 'Shop Drop-off',
        serviceArea: techKarim.area,
        technicianName: techKarim.name,
        technicianEmail: techKarim.email,
        approvalStatus: 'approved',
        isAvailable: true
      },
      {
        title: 'Laptop Motherboard Chip-Level Power Rail Repair',
        category: 'Laptop & PC',
        description: 'Specialized diagnosis of dead or shorted laptop motherboards, replacing burned charging ICs, blown capacitors, and shorted MOSFET power stages.',
        image: 'https://images.unsplash.com/photo-1642229408339-572fa3328d10?auto=format&fit=crop&w=800&q=80',
        basePrice: 95,
        estimatedDuration: '1 day',
        serviceMode: 'Shop Drop-off',
        serviceArea: techKarim.area,
        technicianName: techKarim.name,
        technicianEmail: techKarim.email,
        approvalStatus: 'approved',
        isAvailable: true
      },
      {
        title: 'Split Inverter AC Jet Wash & Deep Servicing',
        category: 'AC',
        description: 'Comprehensive high-pressure jet washing of indoor evaporator cooling fins, blower fan, outdoor condenser coils, and chemical drain pipe flushing.',
        image: 'https://images.unsplash.com/photo-1737012197886-7d5a52ded45b?auto=format&fit=crop&w=800&q=80',
        basePrice: 40,
        estimatedDuration: '2 hours',
        serviceMode: 'Home Visit',
        serviceArea: techRahim.area,
        technicianName: techRahim.name,
        technicianEmail: techRahim.email,
        approvalStatus: 'approved',
        isAvailable: true
      },
      {
        title: 'AC R410A Refrigerant Leak Detection & Gas Charge',
        category: 'AC',
        description: 'Nitrogen pressure leak testing for copper piping, flare nut joint resealing, vacuuming, and pure R410A/R32 gas recharging to factory PSI specifications.',
        image: 'https://images.unsplash.com/photo-1550998251-1e18917c975c?auto=format&fit=crop&w=800&q=80',
        basePrice: 65,
        estimatedDuration: '2-3 hours',
        serviceMode: 'Home Visit',
        serviceArea: techRahim.area,
        technicianName: techRahim.name,
        technicianEmail: techRahim.email,
        approvalStatus: 'approved',
        isAvailable: true
      },
      {
        title: 'Frost-Free Refrigerator Inverter Compressor Replacement',
        category: 'Refrigerator',
        description: 'Safe decommissioning of burned compressors, copper tube brazing, capillary tube filter drier replacement, and vacuum-sealed gas charging.',
        image: 'https://images.unsplash.com/photo-1571175443880-49e1d25b2bc5?auto=format&fit=crop&w=800&q=80',
        basePrice: 110,
        estimatedDuration: '3-4 hours',
        serviceMode: 'Home Visit',
        serviceArea: techRahim.area,
        technicianName: techRahim.name,
        technicianEmail: techRahim.email,
        approvalStatus: 'approved',
        isAvailable: true
      },
      {
        title: 'Refrigerator Defrost Thermostat & Sensor Calibration',
        category: 'Refrigerator',
        description: 'Diagnosis and replacement of faulty defrost timers, bi-metal thermal cutoffs, and cooling sensors causing excessive ice buildup in freezer compartments.',
        image: 'https://images.unsplash.com/photo-1710947949965-8150d227d337?auto=format&fit=crop&w=800&q=80',
        basePrice: 50,
        estimatedDuration: '1-2 hours',
        serviceMode: 'Home Visit',
        serviceArea: techRahim.area,
        technicianName: techRahim.name,
        technicianEmail: techRahim.email,
        approvalStatus: 'approved',
        isAvailable: true
      },
      {
        title: 'Smart LED TV Direct-Backlight Array Replacement',
        category: 'TV',
        description: 'Careful panel disassembly and installation of brand-new aluminum core LED backlight strips to cure dark screen, blue tint, or black screen symptoms.',
        image: 'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=800&q=80',
        basePrice: 70,
        estimatedDuration: '2 hours',
        serviceMode: 'Home Visit',
        serviceArea: techRahim.area,
        technicianName: techRahim.name,
        technicianEmail: techRahim.email,
        approvalStatus: 'approved',
        isAvailable: true
      },
      {
        title: '4K Android TV Mainboard & T-Con Board Repair',
        category: 'TV',
        description: 'Micro-soldering repair for TV logic boards, fixing boot-loop issues, distorted color vertical bars, HDMI port failures, and power board voltage spikes.',
        image: 'https://images.unsplash.com/photo-1461151304267-38535e780c79?auto=format&fit=crop&w=800&q=80',
        basePrice: 85,
        estimatedDuration: '1 day',
        serviceMode: 'Shop Drop-off',
        serviceArea: techKarim.area,
        technicianName: techKarim.name,
        technicianEmail: techKarim.email,
        approvalStatus: 'approved',
        isAvailable: true
      },
      {
        title: 'Front-Loading Washing Machine Bearing Replacement',
        category: 'Washing Machine',
        description: 'Replacement of rusted tub drum bearings, spider arm shaft repair, and water seal replacement eliminating loud roaring noises during spin cycles.',
        image: 'https://images.unsplash.com/photo-1626806787461-102c1bfaaea1?auto=format&fit=crop&w=800&q=80',
        basePrice: 80,
        estimatedDuration: '3 hours',
        serviceMode: 'Home Visit',
        serviceArea: techRahim.area,
        technicianName: techRahim.name,
        technicianEmail: techRahim.email,
        approvalStatus: 'approved',
        isAvailable: true
      },
      {
        title: 'Automatic Washing Machine Water Inlet & Drain Pump Fix',
        category: 'Washing Machine',
        description: 'Troubleshooting and replacement of faulty solenoid water inlet valves and clogged electric drain motor pumps preventing drainage cycles.',
        image: 'https://images.unsplash.com/photo-1545173168-9f1947eebb7f?auto=format&fit=crop&w=800&q=80',
        basePrice: 55,
        estimatedDuration: '1-2 hours',
        serviceMode: 'Home Visit',
        serviceArea: techRahim.area,
        technicianName: techRahim.name,
        technicianEmail: techRahim.email,
        approvalStatus: 'approved',
        isAvailable: true
      },
      {
        title: 'Distribution Board Circuit Breaker & Safety Upgradation',
        category: 'Electrical',
        description: 'Upgrading faulty residential fuse boards with certified RCCB earth-leakage trips and miniature circuit breakers to protect against house fires.',
        image: 'https://images.unsplash.com/photo-1566417110090-6b15a06ec800?auto=format&fit=crop&w=800&q=80',
        basePrice: 60,
        estimatedDuration: '2-3 hours',
        serviceMode: 'Home Visit',
        serviceArea: techRahim.area,
        technicianName: techRahim.name,
        technicianEmail: techRahim.email,
        approvalStatus: 'approved',
        isAvailable: true
      },
      {
        title: 'Complete Home Short-Circuit Diagnosis & Earthing Audit',
        category: 'Electrical',
        description: 'Professional megger insulation testing, grounding resistance measurement, and tracking phantom power leakages tripping residual breakers.',
        image: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=800&q=80',
        basePrice: 50,
        estimatedDuration: '2 hours',
        serviceMode: 'Home Visit',
        serviceArea: techRahim.area,
        technicianName: techRahim.name,
        technicianEmail: techRahim.email,
        approvalStatus: 'approved',
        isAvailable: true
      }
    ]);

    const bookings = await Booking.insertMany([
      {
        serviceId: services[0]._id,
        serviceTitle: services[0].title,
        serviceImage: services[0].image,
        category: services[0].category,
        basePrice: services[0].basePrice,
        technicianName: services[0].technicianName,
        technicianEmail: services[0].technicianEmail,
        customerName: customerUser.name,
        customerEmail: customerUser.email,
        customerPhone: customerUser.phone,
        address: 'House 14, Sector 7, Uttara, Dhaka',
        preferredDate: new Date(Date.now() + 86400000),
        problemDescription: 'iPhone 13 screen has severe glass cracking on the upper corner and green vertical flickering lines.',
        status: 'requested',
        finalAmount: services[0].basePrice,
        paymentStatus: 'unpaid',
        statusHistory: [
          {
            status: 'requested',
            changedAt: new Date(Date.now() - 3600000),
            changedBy: customerUser.email
          }
        ]
      },
      {
        serviceId: services[4]._id,
        serviceTitle: services[4].title,
        serviceImage: services[4].image,
        category: services[4].category,
        basePrice: services[4].basePrice,
        technicianName: services[4].technicianName,
        technicianEmail: services[4].technicianEmail,
        customerName: customerUser.name,
        customerEmail: customerUser.email,
        customerPhone: customerUser.phone,
        address: 'House 14, Sector 7, Uttara, Dhaka',
        preferredDate: new Date(Date.now() + 172800000),
        problemDescription: 'Master bedroom AC blower is blowing lukewarm air with foul mold odor and severe water dripping on the wall.',
        status: 'accepted',
        finalAmount: services[4].basePrice,
        paymentStatus: 'unpaid',
        statusHistory: [
          {
            status: 'requested',
            changedAt: new Date(Date.now() - 7200000),
            changedBy: customerUser.email
          },
          {
            status: 'accepted',
            changedAt: new Date(Date.now() - 1800000),
            changedBy: techRahim.email
          }
        ]
      },
      {
        serviceId: services[2]._id,
        serviceTitle: services[2].title,
        serviceImage: services[2].image,
        category: services[2].category,
        basePrice: services[2].basePrice,
        technicianName: services[2].technicianName,
        technicianEmail: services[2].technicianEmail,
        customerName: customerUser.name,
        customerEmail: customerUser.email,
        customerPhone: customerUser.phone,
        address: 'House 14, Sector 7, Uttara, Dhaka',
        preferredDate: new Date(Date.now() + 259200000),
        problemDescription: 'Dell XPS laptop thermal throttling constantly; fan screams loudly and device shuts down during video calls.',
        status: 'in-progress',
        finalAmount: services[2].basePrice,
        paymentStatus: 'unpaid',
        statusHistory: [
          {
            status: 'requested',
            changedAt: new Date(Date.now() - 14400000),
            changedBy: customerUser.email
          },
          {
            status: 'accepted',
            changedAt: new Date(Date.now() - 7200000),
            changedBy: techKarim.email
          },
          {
            status: 'in-progress',
            changedAt: new Date(Date.now() - 3600000),
            changedBy: techKarim.email
          }
        ]
      },
      {
        serviceId: services[6]._id,
        serviceTitle: services[6].title,
        serviceImage: services[6].image,
        category: services[6].category,
        basePrice: services[6].basePrice,
        technicianName: services[6].technicianName,
        technicianEmail: services[6].technicianEmail,
        customerName: customerUser.name,
        customerEmail: customerUser.email,
        customerPhone: customerUser.phone,
        address: 'House 14, Sector 7, Uttara, Dhaka',
        preferredDate: new Date(Date.now() - 86400000),
        problemDescription: 'Whirlpool inverter refrigerator compressor burned out with electric burning smell; technician installed new compressor.',
        status: 'completed',
        finalAmount: 110,
        paymentStatus: 'unpaid',
        statusHistory: [
          {
            status: 'requested',
            changedAt: new Date(Date.now() - 86400000),
            changedBy: customerUser.email
          },
          {
            status: 'accepted',
            changedAt: new Date(Date.now() - 72000000),
            changedBy: techRahim.email
          },
          {
            status: 'in-progress',
            changedAt: new Date(Date.now() - 43200000),
            changedBy: techRahim.email
          },
          {
            status: 'completed',
            changedAt: new Date(Date.now() - 3600000),
            changedBy: techRahim.email
          }
        ]
      },
      {
        serviceId: services[8]._id,
        serviceTitle: services[8].title,
        serviceImage: services[8].image,
        category: services[8].category,
        basePrice: services[8].basePrice,
        technicianName: services[8].technicianName,
        technicianEmail: services[8].technicianEmail,
        customerName: customerUser.name,
        customerEmail: customerUser.email,
        customerPhone: customerUser.phone,
        address: 'House 14, Sector 7, Uttara, Dhaka',
        preferredDate: new Date(Date.now() - 172800000),
        problemDescription: 'Sony 55-inch LED TV lost backlight completely; sound was audible but panel stayed dark. Backlight strips replaced.',
        status: 'completed',
        finalAmount: 70,
        paymentStatus: 'paid',
        review: {
          rating: 5,
          comment: 'Fantastic same-day repair service. TV looks like brand new again!',
          createdAt: new Date(Date.now() - 3600000)
        },
        statusHistory: [
          {
            status: 'requested',
            changedAt: new Date(Date.now() - 172800000),
            changedBy: customerUser.email
          },
          {
            status: 'accepted',
            changedAt: new Date(Date.now() - 150000000),
            changedBy: techRahim.email
          },
          {
            status: 'in-progress',
            changedAt: new Date(Date.now() - 100000000),
            changedBy: techRahim.email
          },
          {
            status: 'completed',
            changedAt: new Date(Date.now() - 50000000),
            changedBy: techRahim.email
          },
          {
            status: 'paid',
            changedAt: new Date(Date.now() - 7200000),
            changedBy: 'stripe_checkout'
          }
        ]
      }
    ]);

    const paidBooking = bookings[4];
    await Payment.create({
      bookingId: paidBooking._id,
      serviceTitle: paidBooking.serviceTitle,
      customerName: paidBooking.customerName,
      customerEmail: paidBooking.customerEmail,
      technicianName: paidBooking.technicianName,
      technicianEmail: paidBooking.technicianEmail,
      amount: paidBooking.finalAmount,
      currency: 'usd',
      transactionId: `pi_seed_${Date.now()}`,
      stripeSessionId: `cs_seed_${Date.now()}`,
      paymentStatus: 'paid',
      paidAt: new Date(Date.now() - 7200000)
    });

    await addCatalogExtras({
      User,
      Service,
      Booking,
      Payment,
      techPassword,
      custPassword,
      log: (line) => process.stdout.write(line)
    });
    await syncAllServiceStats();
    await runMigrations({ force: true });
    const allServices = await Service.find({});
    for (const s of allServices) {
      if (!s.slug) {
        s.slug = slugify(s.title);
        await s.save();
      }
    }

    process.stdout.write(`Database seed completed successfully:
  - Users: ${users.length} (1 Admin, 2 Technicians, 1 Customer)
  - Services: ${services.length} (Across all 7 repair categories)
  - Bookings: ${bookings.length} (Requested, Accepted, In-Progress, Completed, Paid)
  - Payments: 1 (Stripe transaction recorded)
`);

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    process.stderr.write(`Database seeding failed: ${err.message}\n`);
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    process.exit(1);
  }
};

seedData();
