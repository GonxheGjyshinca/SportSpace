// ------------------------------------------------------------
// db.js - connects to MongoDB with Mongoose
// The connection string comes from MONGODB_URI in backend/.env
// ------------------------------------------------------------
const dns = require('dns');
const mongoose = require('mongoose');

// "mongodb+srv://" addresses need a DNS lookup. On some Windows PCs Node is
// given a local DNS server (127.0.0.1) that refuses these lookups, so in that
// case we ask public DNS servers instead (only for this app, not the whole PC).
if (dns.getServers().every((server) => server === '127.0.0.1' || server === '::1')) {
  dns.setServers(['1.1.1.1', '8.8.8.8']);
}

const User = require('./models/User');
const Reservation = require('./models/Reservation');
const BlockedSlot = require('./models/BlockedSlot');

async function connectToDatabase(options = { seedIfEmpty: true }) {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('\nMONGODB_URI is missing.');
    console.error('Copy backend/.env.example to backend/.env and paste your MongoDB Atlas connection string.\n');
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log('Connected to MongoDB (database "' + mongoose.connection.name + '")');

  // Make sure the unique indexes (double-booking protection) exist before we accept bookings
  await Promise.all([User.init(), Reservation.init(), BlockedSlot.init()]);

  // First start: fill the empty database with example data
  if (options.seedIfEmpty && (await User.countDocuments()) === 0) {
    const { seedDatabase } = require('./seed');
    await seedDatabase();
  }
}

module.exports = { connectToDatabase };
