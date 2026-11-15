// Reservation model - one booked hour for one facility OR one trainer
const mongoose = require('mongoose');

const reservationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Exactly one of these two is set (checked below)
    facility: { type: mongoose.Schema.Types.ObjectId, ref: 'Facility' },
    trainer: { type: mongoose.Schema.Types.ObjectId, ref: 'Trainer' },

    bookingDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ }, // "YYYY-MM-DD"
    startTime: { type: String, required: true, match: /^\d{2}:\d{2}$/ },         // "HH:MM"
    endTime: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
    status: { type: String, enum: ['confirmed', 'cancelled'], default: 'confirmed' },
    totalPrice: { type: Number, required: true, min: 0 },

    // ---- Blockchain record (Polygon) ----
    slotKey: { type: String, required: true },   // bytes32 hash identifying the slot on-chain
    txHash: { type: String },                    // transaction that recorded the booking
    walletAddress: { type: String },             // wallet that signed it
    contractAddress: { type: String },           // contract it was recorded in
    cancelTxHash: { type: String }               // transaction that cancelled it on-chain
  },
  { timestamps: true }
);

// A reservation must belong to exactly one facility or one trainer.
reservationSchema.pre('validate', function () {
  const hasFacility = Boolean(this.facility);
  const hasTrainer = Boolean(this.trainer);
  if (hasFacility === hasTrainer) {
    this.invalidate('facility', 'A reservation needs exactly one facility or one trainer.');
  }
});

// ---- Double booking protection inside MongoDB itself ----
// Only ONE confirmed reservation may exist for the same facility, date and time.
// Cancelled reservations are ignored by the index, so the slot can be booked again.
reservationSchema.index(
  { facility: 1, bookingDate: 1, startTime: 1 },
  { unique: true, partialFilterExpression: { status: 'confirmed', facility: { $type: 'objectId' } } }
);
reservationSchema.index(
  { trainer: 1, bookingDate: 1, startTime: 1 },
  { unique: true, partialFilterExpression: { status: 'confirmed', trainer: { $type: 'objectId' } } }
);
// A blockchain transaction can only be used for one reservation
reservationSchema.index({ txHash: 1 }, { unique: true, partialFilterExpression: { txHash: { $type: 'string' } } });

reservationSchema.set('toJSON', { virtuals: true, versionKey: false, transform: (doc, ret) => { delete ret._id; return ret; } });

module.exports = mongoose.model('Reservation', reservationSchema);
