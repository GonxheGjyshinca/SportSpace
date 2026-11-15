// ------------------------------------------------------------
// server.js - the starting point of the backend
//   npm run dev   (from the project folder) starts backend + React together
// ------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const express = require('express');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const { connectToDatabase } = require('./db');

const authRoutes = require('./routes/auth');
const catalogRoutes = require('./routes/catalog');
const reservationRoutes = require('./routes/reservations');
const adminRoutes = require('./routes/admin');

const app = express();
// API_PORT wins if set; hosting services (Render, Railway...) set PORT
const PORT = process.env.API_PORT || process.env.PORT || 3000;

// When hosted behind HTTPS (Render, Railway...) trust the proxy for secure cookies
app.set('trust proxy', 1);

// 1. Read JSON request bodies into req.body
app.use(express.json());

// 2. Sessions: after login the browser gets a cookie with a random session id.
//    The session itself is stored in MongoDB, so logins survive a server restart.
app.use(session({
  name: 'sportspace.sid',
  secret: process.env.SESSION_SECRET || 'change-this-secret-in-production',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: process.env.MONGODB_URI, collectionName: 'sessions' }),
  cookie: {
    httpOnly: true,                   // page JavaScript cannot read the cookie
    sameSite: 'lax',                  // not sent with requests from other websites
    secure: 'auto',                   // HTTPS-only cookie when the site runs on HTTPS
    maxAge: 1000 * 60 * 60 * 24 * 7   // stay logged in for 7 days
  }
}));

// 3. REST API routes (all start with /api)
app.use('/api', authRoutes);
app.use('/api', catalogRoutes);
app.use('/api', reservationRoutes);
app.use('/api/admin', adminRoutes);

// Unknown API URL -> JSON 404
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found: ' + req.method + ' ' + req.originalUrl });
});

// 4. After "npm run build", Express also serves the React app from frontend/dist.
//    (During development Vite serves it instead, on http://localhost:5173.)
const frontendBuild = path.join(__dirname, '..', 'frontend', 'dist');
if (fs.existsSync(frontendBuild)) {
  app.use(express.static(frontendBuild));
  // React Router handles URLs like /booking, so send index.html for them
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    res.sendFile(path.join(frontendBuild, 'index.html'));
  });
}

// 5. Error handler: turns errors into clear JSON messages
app.use((error, req, res, next) => {
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'The request body is not valid JSON.' });
  }
  if (error.name === 'ValidationError') {
    // Mongoose schema validation, e.g. "Path `name` is required."
    const firstProblem = Object.values(error.errors)[0];
    return res.status(400).json({ error: firstProblem.message });
  }
  if (error.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid value for ' + error.path + '.' });
  }
  if (error.code === 11000) {
    return res.status(409).json({ error: 'This already exists.' });
  }
  if (error.status) {
    return res.status(error.status).json({ error: error.message });
  }
  console.error(error);
  res.status(500).json({ error: 'Something went wrong on the server. Please try again.' });
});

// Connect to MongoDB first, then start listening
connectToDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log('SportSpace API running at http://localhost:' + PORT);
    });
  })
  .catch((error) => {
    console.error('Could not connect to MongoDB:', error.message);
    process.exit(1);
  });
