// Facility model - a pool lane, court or pitch that can be booked per hour
const mongoose = require('mongoose');

const CATEGORIES = ['swimming', 'basketball', 'football', 'tennis'];

const facilitySchema = new mongoose.Schema({
  name: { type: String, required: [true, 'Name is required.'], trim: true, minlength: [2, 'Name must be at least 2 characters.'] },
  description: { type: String, required: [true, 'Description is required.'], trim: true, minlength: [5, 'Description must be at least 5 characters.'] },
  category: { type: String, required: [true, 'Category is required.'], enum: { values: CATEGORIES, message: 'Category must be swimming, basketball, football or tennis.' } },
  pricePerHour: { type: Number, required: [true, 'Price is required.'], min: [0, 'Price must be 0 or more.'] },
  imageUrl: { type: String, default: '', match: [/^(https?:\/\/.*)?$/, 'Image URL must start with http:// or https://'] },
  // Opening hours: bookable one-hour slots run from openHour to closeHour
  openHour: { type: Number, required: true, min: [0, 'Opening hour must be between 0 and 22.'], max: [22, 'Opening hour must be between 0 and 22.'], default: 8 },
  closeHour: { type: Number, required: true, min: [1, 'Closing hour must be between 1 and 23.'], max: [23, 'Closing hour must be between 1 and 23.'], default: 22 }
});

// Opening hours must make sense (checked whenever the document is saved)
facilitySchema.pre('validate', function () {
  if (this.closeHour <= this.openHour) {
    this.invalidate('closeHour', 'Closing hour must be later than opening hour.');
  }
});

facilitySchema.set('toJSON', { virtuals: true, versionKey: false, transform: (doc, ret) => { delete ret._id; return ret; } });

module.exports = mongoose.model('Facility', facilitySchema);
module.exports.CATEGORIES = CATEGORIES;
