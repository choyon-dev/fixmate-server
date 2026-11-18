const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config();

const User = require('../models/User');
const Service = require('../models/Service');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');

const run = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    process.stdout.write('Connected to MongoDB successfully\n');

    const testEmail = `test_${Date.now()}@test.com`;

    const user = new User({
      name: 'Verification User',
      email: testEmail,
      password: 'HashedPassword123',
      role: 'technician'
    });
    await user.validate();

    const service = new Service({
      title: 'AC Gas Refill',
      category: 'AC',
      description: 'Comprehensive AC cooling gas refill with pressure test',
      image: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e',
      basePrice: 50,
      estimatedDuration: '2 hours',
      serviceMode: 'Home Visit',
      serviceArea: 'Dhanmondi, Dhaka',
      technicianName: 'Verification User',
      technicianEmail: testEmail
    });
    await service.validate();

    const booking = new Booking({
      serviceId: new mongoose.Types.ObjectId(),
      serviceTitle: service.title,
      serviceImage: service.image,
      category: service.category,
      basePrice: service.basePrice,
      technicianName: service.technicianName,
      technicianEmail: service.technicianEmail,
      customerName: 'Customer Test',
      customerEmail: 'customer@test.com',
      customerPhone: '01700000000',
      address: '123 Test Street, Dhaka',
      preferredDate: new Date(),
      problemDescription: 'The AC cooling fan is working but no cold air is coming out of the unit',
      status: 'requested',
      statusHistory: [
        {
          status: 'requested',
          changedAt: new Date(),
          changedBy: 'customer@test.com'
        }
      ]
    });
    await booking.validate();

    const payment = new Payment({
      bookingId: booking._id,
      serviceTitle: booking.serviceTitle,
      customerName: booking.customerName,
      customerEmail: booking.customerEmail,
      technicianName: booking.technicianName,
      technicianEmail: booking.technicianEmail,
      amount: 50,
      transactionId: 'pi_test_123456789',
      stripeSessionId: 'cs_test_123456789'
    });
    await payment.validate();

    process.stdout.write('All 4 Mongoose models validated successfully\n');
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    process.stderr.write(`Schema test failed: ${err.message}\n`);
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    process.exit(1);
  }
};

run();
