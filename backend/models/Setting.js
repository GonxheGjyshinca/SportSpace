// Setting model - simple key/value settings stored in the database.
// Used for the smart contract address, so the admin can deploy the
// contract from the website without editing files or restarting.
const mongoose = require('mongoose');

const settingSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  value: { type: String, default: '' }
});

module.exports = mongoose.model('Setting', settingSchema);
