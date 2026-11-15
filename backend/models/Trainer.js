// Trainer model - a coach who can be booked for one-hour sessions
const mongoose = require('mongoose');

const trainerSchema = new mongoose.Schema({
  name: { type: String, required: [true, 'Name is required.'], trim: true, minlength: [2, 'Name must be at least 2 characters.'] },
  specialty: { type: String, required: [true, 'Specialty is required.'], trim: true, minlength: [2, 'Specialty must be at least 2 characters.'] },
  bio: { type: String, default: '', trim: true },
  pricePerSession: { type: Number, required: [true, 'Price is required.'], min: [0, 'Price must be 0 or more.'] },
  imageUrl: { type: String, default: '', match: [/^(https?:\/\/.*)?$/, 'Image URL must start with http:// or https://'] },
  openHour: { type: Number, required: true, min: [0, 'Opening hour must be between 0 and 22.'], max: [22, 'Opening hour must be between 0 and 22.'], default: 8 },
  closeHour: { type: Number, required: true, min: [1, 'Closing hour must be between 1 and 23.'], max: [23, 'Closing hour must be between 1 and 23.'], default: 20 }
});

// Opening hours must make sense (checked whenever the document is saved)
trainerSchema.pre('validate', function () {
  if (this.closeHour <= this.openHour) {
    this.invalidate('closeHour', 'Closing hour must be later than opening hour.');
  }
});

trainerSchema.set('toJSON', { virtuals: true, versionKey: false, transform: (doc, ret) => { delete ret._id; return ret; } });

module.exports = mongoose.model('Trainer', trainerSchema);
