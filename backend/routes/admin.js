// ------------------------------------------------------------
// Admin routes - mounted at /api/admin
// Every route here is protected by requireAdmin, so the backend refuses
// non-admin users even if they call the URL directly.
// Invalid input (e.g. a missing name) is caught by the Mongoose schema
// and turned into a 400 error by the error handler in server.js.
// ------------------------------------------------------------
const express = require('express');
const mongoose = require('mongoose');
const Facility = require('../models/Facility');
const Trainer = require('../models/Trainer');
const Reservation = require('../models/Reservation');
const BlockedSlot = require('../models/BlockedSlot');
const User = require('../models/User');
const { requireAdmin } = require('../middleware/auth');
const { BOOKING_TYPES, findBookableItem, formatReservation } = require('../helpers/slots');
const { isValidDateString, buildHourlySlots } = require('../helpers/time');
const { verifyDeployment, saveContractAddress, getPublicConfig } = require('../helpers/blockchain');

const router = express.Router();
router.use(requireAdmin);

// Only these fields may be set from the admin forms
const FACILITY_FIELDS = ['name', 'description', 'category', 'pricePerHour', 'imageUrl', 'openHour', 'closeHour'];
const TRAINER_FIELDS = ['name', 'specialty', 'bio', 'pricePerSession', 'imageUrl', 'openHour', 'closeHour'];

// Copies the allowed fields from the request body into a plain object
function pickFields(body, fields) {
  const data = {};
  fields.forEach((field) => {
    if (body[field] !== undefined) data[field] = body[field];
  });
  return data;
}

// Finds a document by id or returns null (also for badly formed ids)
function findByIdSafe(Model, id) {
  return mongoose.isValidObjectId(id) ? Model.findById(id) : null;
}

// ---------- Reservations ----------

// GET /api/admin/reservations -> every reservation with user and facility/trainer
router.get('/reservations', async (req, res) => {
  const reservations = await Reservation.find()
    .populate('user')
    .populate('facility')
    .populate('trainer')
    .sort({ bookingDate: -1, startTime: -1 });
  res.json(reservations.map(formatReservation));
});

// ---------- Users ----------

// GET /api/admin/users -> all users (the model hides password hashes)
router.get('/users', async (req, res) => {
  const users = await User.find().sort({ createdAt: 1 });
  // Count active bookings per user with one aggregation query
  const counts = await Reservation.aggregate([
    { $match: { status: 'confirmed' } },
    { $group: { _id: '$user', count: { $sum: 1 } } }
  ]);
  const countByUser = {};
  counts.forEach((row) => { countByUser[String(row._id)] = row.count; });

  res.json(users.map((user) => ({ ...user.toJSON(), bookingCount: countByUser[user.id] || 0 })));
});

// ---------- Facilities: Create, Update, Delete (Read is public) ----------

router.post('/facilities', async (req, res) => {
  const facility = await Facility.create(pickFields(req.body, FACILITY_FIELDS));
  res.status(201).json(facility);
});

router.put('/facilities/:id', async (req, res) => {
  const facility = await findByIdSafe(Facility, req.params.id);
  if (!facility) return res.status(404).json({ error: 'Facility not found.' });
  facility.set(pickFields(req.body, FACILITY_FIELDS));
  await facility.save(); // runs the schema validation again
  res.json(facility);
});

router.delete('/facilities/:id', async (req, res) => {
  const facility = await findByIdSafe(Facility, req.params.id);
  if (!facility) return res.status(404).json({ error: 'Facility not found.' });

  // Reservations point to this facility, so we keep the history safe.
  const bookingCount = await Reservation.countDocuments({ facility: facility._id });
  if (bookingCount > 0) {
    return res.status(409).json({ error: 'This facility has ' + bookingCount + ' reservation(s) and cannot be deleted. Edit it instead.' });
  }
  await BlockedSlot.deleteMany({ facility: facility._id });
  await facility.deleteOne();
  res.json({ message: 'Facility deleted.' });
});

// ---------- Trainers ----------

router.post('/trainers', async (req, res) => {
  const trainer = await Trainer.create(pickFields(req.body, TRAINER_FIELDS));
  res.status(201).json(trainer);
});

router.put('/trainers/:id', async (req, res) => {
  const trainer = await findByIdSafe(Trainer, req.params.id);
  if (!trainer) return res.status(404).json({ error: 'Trainer not found.' });
  trainer.set(pickFields(req.body, TRAINER_FIELDS));
  await trainer.save();
  res.json(trainer);
});

router.delete('/trainers/:id', async (req, res) => {
  const trainer = await findByIdSafe(Trainer, req.params.id);
  if (!trainer) return res.status(404).json({ error: 'Trainer not found.' });

  const bookingCount = await Reservation.countDocuments({ trainer: trainer._id });
  if (bookingCount > 0) {
    return res.status(409).json({ error: 'This trainer has ' + bookingCount + ' reservation(s) and cannot be deleted. Edit them instead.' });
  }
  await BlockedSlot.deleteMany({ trainer: trainer._id });
  await trainer.deleteOne();
  res.json({ message: 'Trainer deleted.' });
});

// ---------- Availability: closed slots ----------

// GET /api/admin/blocked-slots
router.get('/blocked-slots', async (req, res) => {
  const blockedSlots = await BlockedSlot.find().populate('facility').populate('trainer').sort({ blockDate: 1, startTime: 1 });
  res.json(blockedSlots.map((b) => ({
    id: b.id,
    type: b.facility ? 'facility' : 'trainer',
    itemName: (b.facility || b.trainer || { name: 'Removed item' }).name,
    blockDate: b.blockDate,
    startTime: b.startTime,
    reason: b.reason
  })));
});

// POST /api/admin/blocked-slots  { type, id, date, startTime, reason }
router.post('/blocked-slots', async (req, res) => {
  const { type, id, date, startTime } = req.body;

  if (!BOOKING_TYPES.includes(type)) return res.status(400).json({ error: 'type must be "facility" or "trainer".' });
  if (!isValidDateString(date)) return res.status(400).json({ error: 'Please choose a valid date.' });

  const item = await findBookableItem(type, id);
  if (!item) return res.status(404).json({ error: 'The selected ' + type + ' does not exist.' });

  const isOpenAtThatTime = buildHourlySlots(item.openHour, item.closeHour).some((slot) => slot.start_time === startTime);
  if (!isOpenAtThatTime) return res.status(400).json({ error: item.name + ' is not open at that time.' });

  const existingBooking = await Reservation.exists({ [type]: item.id, bookingDate: date, startTime: startTime, status: 'confirmed' });
  if (existingBooking) {
    return res.status(409).json({ error: 'Someone has booked this slot. Cancel that reservation first.' });
  }

  try {
    const blocked = await BlockedSlot.create({ [type]: item.id, blockDate: date, startTime: startTime, reason: req.body.reason || '' });
    res.status(201).json({ message: 'Slot closed.', id: blocked.id });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'This slot is already closed.' });
    throw error;
  }
});

// DELETE /api/admin/blocked-slots/:id -> reopen a slot
router.delete('/blocked-slots/:id', async (req, res) => {
  const blocked = await findByIdSafe(BlockedSlot, req.params.id);
  if (!blocked) return res.status(404).json({ error: 'Closed slot not found.' });
  await blocked.deleteOne();
  res.json({ message: 'Slot reopened.' });
});

// ---------- Blockchain: save the deployed contract ----------

// POST /api/admin/contract  { txHash }
// The admin deploys the contract with MetaMask on the Admin page, then the
// backend checks the deployment and remembers the new contract address.
router.post('/contract', async (req, res) => {
  const contractAddress = await verifyDeployment(req.body.txHash);
  await saveContractAddress(contractAddress);
  res.json({ message: 'Contract saved.', config: await getPublicConfig() });
});

module.exports = router;
