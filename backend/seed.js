// ------------------------------------------------------------
// seed.js - example data so the project can be demonstrated immediately
//   - runs automatically when the database is empty (see db.js)
//   - "npm run seed" deletes everything and inserts it again
// ------------------------------------------------------------
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const Facility = require('./models/Facility');
const Trainer = require('./models/Trainer');
const Reservation = require('./models/Reservation');
const BlockedSlot = require('./models/BlockedSlot');
const Setting = require('./models/Setting');
const { addDaysToToday } = require('./helpers/time');
const { computeSlotKey } = require('./helpers/blockchain');

const IMAGE = (photoId) => `https://images.unsplash.com/photo-${photoId}?auto=format&fit=crop&w=900&q=70`;

async function seedDatabase() {
  console.log('Seeding the database with example data...');

  // --- Users (passwords are hashed with bcrypt)
  const [admin, alex, sam] = await User.create([
    { name: 'Jordan Hayes', email: 'admin@sportspace.com', passwordHash: bcrypt.hashSync('admin123', 10), role: 'admin' },
    { name: 'Alex Morgan', email: 'alex@example.com', passwordHash: bcrypt.hashSync('password123', 10) },
    { name: 'Sam Rivera', email: 'sam@example.com', passwordHash: bcrypt.hashSync('password123', 10) }
  ]);

  // --- Facilities (created one by one so they keep this order)
  const facilityData = [
    { name: 'Olympic Pool Lane 1', description: '50 m competition lane with a starting block. Ideal for interval training and fast swimmers.', category: 'swimming', pricePerHour: 12, imageUrl: IMAGE('1560090995-01632a28895b'), openHour: 6, closeHour: 22 },
    { name: 'Olympic Pool Lane 2', description: '50 m lane for steady distance swimming, with a pace clock on the wall.', category: 'swimming', pricePerHour: 12, imageUrl: IMAGE('1519315901367-f34ff9154487'), openHour: 6, closeHour: 22 },
    { name: 'Olympic Pool Lane 3', description: '50 m lane next to the shallow end. Good for technique work and kick sets.', category: 'swimming', pricePerHour: 10, imageUrl: IMAGE('1530549387789-4c1017266635'), openHour: 6, closeHour: 22 },
    { name: 'Small Pool', description: 'Heated 20 m outdoor pool, 1.2 m deep. Great for beginners, kids and aqua fitness.', category: 'swimming', pricePerHour: 25, imageUrl: IMAGE('1576013551627-0cc20b96c2a7'), openHour: 8, closeHour: 20 },
    { name: 'Indoor Basketball Court', description: 'Full-size hardwood court with adjustable hoops and scoreboard. Fits 10 players.', category: 'basketball', pricePerHour: 40, imageUrl: IMAGE('1504450758481-7338eba7524a'), openHour: 8, closeHour: 22 },
    { name: 'Football Field', description: 'Floodlit 7-a-side artificial grass pitch with goals and changing rooms.', category: 'football', pricePerHour: 60, imageUrl: IMAGE('1459865264687-595d652de67e'), openHour: 9, closeHour: 22 },
    { name: 'Tennis Court 1 (Hard)', description: 'Outdoor hard court with night lighting. Rackets available at reception.', category: 'tennis', pricePerHour: 20, imageUrl: IMAGE('1595435934249-5df7ed86e1c0'), openHour: 7, closeHour: 22 },
    { name: 'Tennis Court 2 (Clay)', description: 'Classic red clay court, groomed every morning. Slower ball, longer rallies.', category: 'tennis', pricePerHour: 24, imageUrl: IMAGE('1554068865-24cecd4e34b8'), openHour: 8, closeHour: 20 }
  ];
  const facilities = [];
  for (const data of facilityData) facilities.push(await Facility.create(data));

  // --- Trainers
  const trainerData = [
    { name: 'Emma Novak', specialty: 'Swimming technique', bio: 'Former national team swimmer. Fixes your stroke with video feedback.', pricePerSession: 45, imageUrl: IMAGE('1438761681033-6461ffad8d80'), openHour: 7, closeHour: 19 },
    { name: 'Lucas Brandt', specialty: 'Learn to swim', bio: 'Patient coach for adults learning to swim and kids from age 5.', pricePerSession: 35, imageUrl: IMAGE('1500648767791-00dcc994a43e'), openHour: 9, closeHour: 18 },
    { name: 'Sofia Marin', specialty: 'Triathlon swimming', bio: 'Open-water and triathlon coach. Endurance plans and pacing.', pricePerSession: 50, imageUrl: IMAGE('1544005313-94ddf0286df2'), openHour: 6, closeHour: 14 },
    { name: 'Daniel Okafor', specialty: 'Tennis', bio: 'ITF level 2 coach. Private lessons for all levels.', pricePerSession: 40, imageUrl: IMAGE('1507003211169-0a1dd7228f2d'), openHour: 10, closeHour: 20 },
    { name: 'Mia Jensen', specialty: 'Basketball', bio: 'Shooting, ball handling and footwork sessions for teens and adults.', pricePerSession: 38, imageUrl: IMAGE('1594381898411-846e7d193883'), openHour: 12, closeHour: 21 }
  ];
  const trainers = [];
  for (const data of trainerData) trainers.push(await Trainer.create(data));

  // --- Example reservations (dates relative to today, so the demo always works)
  function booking(user, type, item, daysFromToday, startTime, price) {
    const date = addDaysToToday(daysFromToday);
    const endTime = String(Number(startTime.slice(0, 2)) + 1).padStart(2, '0') + ':00';
    return {
      user: user._id,
      [type]: item._id,
      bookingDate: date,
      startTime,
      endTime,
      totalPrice: price,
      slotKey: computeSlotKey(type, item.id, date, startTime)
    };
  }
  await Reservation.create([
    // Alex: upcoming + past bookings
    booking(alex, 'facility', facilities[0], 1, '18:00', 12),
    booking(alex, 'trainer', trainers[0], 2, '09:00', 45),
    booking(alex, 'facility', facilities[4], -3, '19:00', 40),
    booking(alex, 'facility', facilities[6], -10, '17:00', 20),
    // Sam: these show as "Booked" for everyone else
    booking(sam, 'facility', facilities[0], 1, '07:00', 12),
    booking(sam, 'facility', facilities[0], 1, '17:00', 12),
    booking(sam, 'facility', facilities[4], 1, '20:00', 40),
    booking(sam, 'trainer', trainers[0], 1, '10:00', 45)
  ]);

  // --- Closed slots: pool maintenance
  await BlockedSlot.create([
    { facility: facilities[0]._id, blockDate: addDaysToToday(2), startTime: '06:00', reason: 'Pool maintenance' },
    { facility: facilities[0]._id, blockDate: addDaysToToday(2), startTime: '07:00', reason: 'Pool maintenance' }
  ]);

  console.log('Example data ready. Admin login: ' + admin.email + ' / admin123');
}

// Deletes all data (used by "npm run seed")
async function clearDatabase() {
  await Promise.all([
    User.deleteMany({}), Facility.deleteMany({}), Trainer.deleteMany({}),
    Reservation.deleteMany({}), BlockedSlot.deleteMany({}), Setting.deleteMany({})
  ]);
}

module.exports = { seedDatabase };

// When run directly ("npm run seed"): wipe and seed again
if (require.main === module) {
  const { connectToDatabase } = require('./db');
  const mongoose = require('mongoose');
  (async () => {
    await connectToDatabase({ seedIfEmpty: false });
    await clearDatabase();
    await seedDatabase();
    await mongoose.disconnect();
  })().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
