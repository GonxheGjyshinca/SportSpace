// ------------------------------------------------------------
// Authentication routes: register, login, logout, current user
// ------------------------------------------------------------
const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { getCurrentUser } = require('../middleware/auth');

const router = express.Router();

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Stores the user id in the session = the user is now logged in.
// regenerate() gives the user a brand-new session id, which protects
// against "session fixation" attacks.
function logUserIn(req, user) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) return reject(error);
      req.session.userId = user.id;
      req.session.save((saveError) => (saveError ? reject(saveError) : resolve()));
    });
  });
}

// POST /api/register  { name, email, password }
router.post('/register', async (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (name.length < 2 || name.length > 60) {
    return res.status(400).json({ error: 'Name must be between 2 and 60 characters.' });
  }
  if (!EMAIL_PATTERN.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  if (await User.exists({ email: email })) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  // Never store the real password - only its bcrypt hash.
  const user = await User.create({ name, email, passwordHash: bcrypt.hashSync(password, 10), role: 'user' });

  await logUserIn(req, user); // log the new user in straight away
  res.status(201).json({ message: 'Account created.', user: user });
});

// POST /api/login  { email, password }
router.post('/login', async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!email || !password) {
    return res.status(400).json({ error: 'Please enter your email and password.' });
  }

  const user = await User.findOne({ email: email });

  // Same message for "wrong email" and "wrong password", so attackers
  // cannot find out which emails are registered.
  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }

  await logUserIn(req, user);
  res.json({ message: 'Logged in.', user: user });
});

// POST /api/logout
router.post('/logout', (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie('sportspace.sid');
    res.json({ message: 'Logged out.' });
  });
});

// GET /api/me  -> who is logged in? (user is null for visitors)
router.get('/me', async (req, res) => {
  res.json({ user: await getCurrentUser(req) });
});

module.exports = router;
