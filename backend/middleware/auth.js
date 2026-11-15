// ------------------------------------------------------------
// Authentication middleware
// A middleware is a function that runs BEFORE the route handler.
// It can let the request continue (next()) or stop it with an error.
// ------------------------------------------------------------
const mongoose = require('mongoose');
const User = require('../models/User');

// Looks up the logged-in user from the session. Returns null for visitors.
async function getCurrentUser(req) {
  if (!req.session || !mongoose.isValidObjectId(req.session.userId)) {
    return null;
  }
  return User.findById(req.session.userId);
}

// Only logged-in users may continue. Adds the user to req.user.
async function requireLogin(req, res, next) {
  const user = await getCurrentUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Please log in to continue.' });
  }
  req.user = user;
  next();
}

// Only admins may continue.
async function requireAdmin(req, res, next) {
  const user = await getCurrentUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Please log in to continue.' });
  }
  if (user.role !== 'admin') {
    return res.status(403).json({ error: 'Only administrators can do this.' });
  }
  req.user = user;
  next();
}

module.exports = { getCurrentUser, requireLogin, requireAdmin };
