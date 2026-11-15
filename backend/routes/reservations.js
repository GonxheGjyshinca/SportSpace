// ------------------------------------------------------------
// Reservation routes (logged-in users only)
// ------------------------------------------------------------
const express = require('express');
const mongoose = require('mongoose');
const Reservation = require('../models/Reservation');
const { requireLogin } = require('../middleware/auth');
const { BOOKING_TYPES, findBookableItem, getSlotsForDay, formatReservation } = require('../helpers/slots');
const { isValidDateString, isDateInBookingWindow, isPastSlot } = require('../helpers/time');
const { computeSlotKey, getContractAddress, verifyBookingRecorded, verifyBookingCancelled } = require('../helpers/blockchain');

const router = express.Router();

// Loads a reservation and checks that the logged-in user may change it.
// Returns the reservation, or sends an error response and returns null.
async function loadOwnReservation(req, res) {
  const reservation = mongoose.isValidObjectId(req.params.id) ? await Reservation.findById(req.params.id) : null;
  if (!reservation) {
    res.status(404).json({ error: 'Reservation not found.' });
    return null;
  }
  if (!reservation.user.equals(req.user._id) && req.user.role !== 'admin') {
    res.status(403).json({ error: 'You can only change your own reservations.' });
    return null;
  }
  return reservation;
}

// GET /api/my-bookings -> the logged-in user's bookings, split into upcoming and past
router.get('/my-bookings', requireLogin, async (req, res) => {
  const reservations = await Reservation.find({ user: req.user._id })
    .populate('facility')
    .populate('trainer')
    .sort({ bookingDate: 1, startTime: 1 });

  const bookings = reservations.map(formatReservation);
  res.json({
    upcoming: bookings.filter((b) => b.isUpcoming),
    past: bookings.filter((b) => !b.isUpcoming).reverse() // most recent first
  });
});

// POST /api/reservations  { type: "facility"|"trainer", id, date, startTime }
router.post('/reservations', requireLogin, async (req, res) => {
  const { type, id, date, startTime } = req.body;

  // 1. Basic validation
  if (!BOOKING_TYPES.includes(type)) {
    return res.status(400).json({ error: 'type must be "facility" or "trainer".' });
  }
  if (!isValidDateString(date)) {
    return res.status(400).json({ error: 'Please choose a valid date.' });
  }
  if (typeof startTime !== 'string' || !/^\d{2}:\d{2}$/.test(startTime)) {
    return res.status(400).json({ error: 'Please choose a time slot.' });
  }

  const item = await findBookableItem(type, id);
  if (!item) {
    return res.status(404).json({ error: 'The selected ' + type + ' does not exist.' });
  }
  if (!isDateInBookingWindow(date)) {
    return res.status(400).json({ error: 'This date cannot be booked. Choose a day within the next two weeks.' });
  }

  // 2. Check availability again on the server (never trust the browser)
  const slot = (await getSlotsForDay(type, item, date)).find((s) => s.startTime === startTime);
  if (!slot) return res.status(400).json({ error: item.name + ' is not open at ' + startTime + '.' });
  if (slot.status === 'past') return res.status(400).json({ error: 'This time has already passed. Choose a later slot.' });
  if (slot.status === 'blocked') return res.status(409).json({ error: 'This slot is closed. Choose another time.' });
  if (slot.status === 'booked') return res.status(409).json({ error: 'Someone just booked this slot. Choose another time.' });

  // 3. Save. The price comes from the database, not from the browser.
  //    If two requests arrive at the same moment, the unique index in
  //    MongoDB lets only one succeed (error code 11000 -> 409 below).
  try {
    const reservation = await Reservation.create({
      user: req.user._id,
      facility: type === 'facility' ? item.id : undefined,
      trainer: type === 'trainer' ? item.id : undefined,
      bookingDate: date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      totalPrice: item.price,
      slotKey: computeSlotKey(type, item.id, date, slot.startTime)
    });
    await reservation.populate(['facility', 'trainer']);
    res.status(201).json({ message: 'Booking confirmed.', reservation: formatReservation(reservation) });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ error: 'Someone just booked this slot. Choose another time.' });
    }
    throw error;
  }
});

// POST /api/reservations/:id/blockchain  { txHash }
// After the user recorded the booking on Polygon with their wallet,
// the backend checks the transaction and saves the proof.
router.post('/reservations/:id/blockchain', requireLogin, async (req, res) => {
  const reservation = await loadOwnReservation(req, res);
  if (!reservation) return;

  if (reservation.status !== 'confirmed') {
    return res.status(400).json({ error: 'Only confirmed bookings can be recorded on the blockchain.' });
  }
  if (reservation.txHash) {
    return res.status(409).json({ error: 'This booking is already recorded on the blockchain.' });
  }

  const { walletAddress, contractAddress } = await verifyBookingRecorded(req.body.txHash, reservation);

  reservation.txHash = req.body.txHash;
  reservation.walletAddress = walletAddress;
  reservation.contractAddress = contractAddress;
  await reservation.save();
  await reservation.populate(['facility', 'trainer']);

  res.json({ message: 'Booking recorded on the blockchain.', reservation: formatReservation(reservation) });
});

// DELETE /api/reservations/:id   body (only for on-chain bookings): { cancelTxHash }
// Users cancel their own upcoming bookings. Admins can cancel any upcoming booking.
router.delete('/reservations/:id', requireLogin, async (req, res) => {
  const reservation = await loadOwnReservation(req, res);
  if (!reservation) return;

  if (reservation.status === 'cancelled') {
    return res.status(400).json({ error: 'This reservation is already cancelled.' });
  }
  if (isPastSlot(reservation.bookingDate, reservation.startTime)) {
    return res.status(400).json({ error: 'Past reservations cannot be cancelled.' });
  }

  // A booking recorded in the CURRENT contract must also be cancelled on-chain,
  // otherwise the slot would stay taken there.
  const currentContract = await getContractAddress();
  const mustCancelOnChain = reservation.txHash && currentContract &&
    reservation.contractAddress.toLowerCase() === currentContract.toLowerCase();

  if (mustCancelOnChain) {
    const cancelTxHash = req.body && req.body.cancelTxHash;
    if (!cancelTxHash) {
      return res.status(400).json({ error: 'This booking is on the blockchain. Cancel it with your wallet first.' });
    }
    await verifyBookingCancelled(cancelTxHash, reservation);
    reservation.cancelTxHash = cancelTxHash;
  }

  // We keep the document for history and only change its status.
  // The unique index only looks at "confirmed" bookings, so the slot is free again.
  reservation.status = 'cancelled';
  await reservation.save();
  res.json({ message: 'Reservation cancelled.' });
});

module.exports = router;
