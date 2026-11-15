// ------------------------------------------------------------
// Public routes: facilities, trainers, availability, blockchain settings.
// Visitors can use these without logging in.
// ------------------------------------------------------------
const express = require('express');
const mongoose = require('mongoose');
const Facility = require('../models/Facility');
const Trainer = require('../models/Trainer');
const { BOOKING_TYPES, findBookableItem, getSlotsForDay } = require('../helpers/slots');
const { isValidDateString, isDateInBookingWindow, todayString, BOOKING_DAYS_AHEAD } = require('../helpers/time');
const { getPublicConfig } = require('../helpers/blockchain');

const router = express.Router();

// GET /api/facilities                  -> all facilities
// GET /api/facilities?category=tennis  -> only tennis
router.get('/facilities', async (req, res) => {
  const filter = req.query.category ? { category: String(req.query.category) } : {};
  res.json(await Facility.find(filter).sort({ _id: 1 }));
});

// GET /api/facilities/:id
router.get('/facilities/:id', async (req, res) => {
  const facility = mongoose.isValidObjectId(req.params.id) ? await Facility.findById(req.params.id) : null;
  if (!facility) return res.status(404).json({ error: 'Facility not found.' });
  res.json(facility);
});

// GET /api/trainers
router.get('/trainers', async (req, res) => {
  res.json(await Trainer.find().sort({ _id: 1 }));
});

// GET /api/trainers/:id
router.get('/trainers/:id', async (req, res) => {
  const trainer = mongoose.isValidObjectId(req.params.id) ? await Trainer.findById(req.params.id) : null;
  if (!trainer) return res.status(404).json({ error: 'Trainer not found.' });
  res.json(trainer);
});

// GET /api/availability?type=facility&id=...&date=2026-11-20
// Returns every hourly slot of that day and whether it can be booked.
router.get('/availability', async (req, res) => {
  const { type, id, date } = req.query;

  if (!BOOKING_TYPES.includes(type)) {
    return res.status(400).json({ error: 'type must be "facility" or "trainer".' });
  }
  if (!isValidDateString(date)) {
    return res.status(400).json({ error: 'date must be a valid date in the format YYYY-MM-DD.' });
  }

  const item = await findBookableItem(type, id);
  if (!item) {
    return res.status(404).json({ error: 'The selected ' + type + ' does not exist.' });
  }

  let slots = await getSlotsForDay(type, item, date);
  // Outside the booking window every slot is unavailable
  if (!isDateInBookingWindow(date)) {
    slots = slots.map((slot) => ({ ...slot, status: date < todayString() ? 'past' : 'blocked' }));
  }

  res.json({ type, item, date, bookingDaysAhead: BOOKING_DAYS_AHEAD, slots });
});

// GET /api/blockchain/config -> network, chain id and contract address for the frontend
router.get('/blockchain/config', async (req, res) => {
  res.json(await getPublicConfig());
});

module.exports = router;
