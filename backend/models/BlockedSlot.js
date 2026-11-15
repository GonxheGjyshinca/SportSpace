// BlockedSlot model - a time an admin has closed (maintenance, events, trainer day off)
const mongoose = require('mongoose');

const blockedSlotSchema = new mongoose.Schema({
  facility: { type: mongoose.Schema.Types.ObjectId, ref: 'Facility' },
  trainer: { type: mongoose.Schema.Types.ObjectId, ref: 'Trainer' },
  blockDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  startTime: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
  reason: { type: String, default: '', trim: true, maxlength: 80 }
});

blockedSlotSchema.index(
  { facility: 1, blockDate: 1, startTime: 1 },
  { unique: true, partialFilterExpression: { facility: { $type: 'objectId' } } }
);
blockedSlotSchema.index(
  { trainer: 1, blockDate: 1, startTime: 1 },
  { unique: true, partialFilterExpression: { trainer: { $type: 'objectId' } } }
);

blockedSlotSchema.set('toJSON', { virtuals: true, versionKey: false, transform: (doc, ret) => { delete ret._id; return ret; } });

module.exports = mongoose.model('BlockedSlot', blockedSlotSchema);
