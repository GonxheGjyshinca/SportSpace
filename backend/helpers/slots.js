// ------------------------------------------------------------
// Slot helpers - shared by the availability route and the
// reservation route, so both use exactly the same rules.
// ------------------------------------------------------------
const mongoose = require('mongoose');
const Facility = require('../models/Facility');
const Trainer = require('../models/Trainer');
const Reservation = require('../models/Reservation');
const BlockedSlot = require('../models/BlockedSlot');
const { buildHourlySlots, isPastSlot } = require('./time');

// The two kinds of things a user can book.
const BOOKING_TYPES = ['facility', 'trainer'];

// Finds a facility or trainer by id and returns it in one common shape:
// { id, name, price, openHour, closeHour, imageUrl }
// Returns null if it does not exist.
async function findBookableItem(type, id) {
  if (!mongoose.isValidObjectId(id)) return null;

  if (type === 'facility') {
    const facility = await Facility.findById(id);
    if (!facility) return null;
    return { id: facility.id, name: facility.name, price: facility.pricePerHour, openHour: facility.openHour, closeHour: facility.closeHour, imageUrl: facility.imageUrl };
  }
  if (type === 'trainer') {
    const trainer = await Trainer.findById(id);
    if (!trainer) return null;
    return { id: trainer.id, name: trainer.name, price: trainer.pricePerSession, openHour: trainer.openHour, closeHour: trainer.closeHour, imageUrl: trainer.imageUrl };
  }
  return null;
}

// Returns every hourly slot of one day with a status:
//   "available" - can be booked
//   "booked"    - someone already has a confirmed reservation
//   "blocked"   - closed by an admin
//   "past"      - the start time has already passed
async function getSlotsForDay(type, item, date) {
  // type is "facility" or "trainer" - the same as the field name in the models
  const bookedTimes = (await Reservation.find({ [type]: item.id, bookingDate: date, status: 'confirmed' }).select('startTime'))
    .map((reservation) => reservation.startTime);

  const blockedTimes = (await BlockedSlot.find({ [type]: item.id, blockDate: date }).select('startTime'))
    .map((blocked) => blocked.startTime);

  return buildHourlySlots(item.openHour, item.closeHour).map((slot) => {
    let status = 'available';
    if (isPastSlot(date, slot.start_time)) {
      status = 'past';
    } else if (bookedTimes.includes(slot.start_time)) {
      status = 'booked';
    } else if (blockedTimes.includes(slot.start_time)) {
      status = 'blocked';
    }
    return { startTime: slot.start_time, endTime: slot.end_time, status: status };
  });
}

// Turns a reservation (with facility/trainer/user populated) into the JSON the frontend uses.
function formatReservation(reservation) {
  const item = reservation.facility || reservation.trainer;
  const result = {
    id: reservation.id,
    type: reservation.facility ? 'facility' : 'trainer',
    itemId: item ? item.id : null,
    itemName: item ? item.name : 'Removed item',
    itemDetail: item ? (reservation.facility ? item.category : item.specialty) : '',
    imageUrl: item ? item.imageUrl : '',
    bookingDate: reservation.bookingDate,
    startTime: reservation.startTime,
    endTime: reservation.endTime,
    status: reservation.status,
    totalPrice: reservation.totalPrice,
    isUpcoming: reservation.status === 'confirmed' && !isPastSlot(reservation.bookingDate, reservation.startTime),
    // Blockchain details
    slotKey: reservation.slotKey,
    onChain: Boolean(reservation.txHash),
    txHash: reservation.txHash || null,
    walletAddress: reservation.walletAddress || null,
    contractAddress: reservation.contractAddress || null,
    cancelTxHash: reservation.cancelTxHash || null,
    createdAt: reservation.createdAt
  };
  if (reservation.user && reservation.user.email) {
    result.userName = reservation.user.name;
    result.userEmail = reservation.user.email;
  }
  return result;
}

module.exports = { BOOKING_TYPES, findBookableItem, getSlotsForDay, formatReservation };
