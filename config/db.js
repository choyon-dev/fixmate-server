const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI);
    process.stdout.write(`MongoDB Connected: ${conn.connection.host}\n`);
    return conn;
  } catch (err) {
    process.stderr.write(`MongoDB Connection Error: ${err.message}\n`);
    process.exit(1);
  }
};

module.exports = connectDB;
