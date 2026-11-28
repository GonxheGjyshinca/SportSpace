# SportSpace

A full-stack sports facility booking website. Visitors browse pools, courts, a football pitch and personal trainers and see live availability. Logged-in users book and cancel one-hour sessions, and can record each booking on the **Polygon** blockchain as public, tamper-proof proof. An admin dashboard manages everything, including deploying the smart contract.

| Part | Technology |
|------|------------|
| Frontend | React 19 + Tailwind CSS 4 + Vite |
| Backend | Node.js + Express 5 (REST API) |
| Database | MongoDB (Atlas) with Mongoose |
| Blockchain | Solidity smart contract on Polygon, used through **viem** |
| Network | Polygon Amoy testnet while developing, Polygon mainnet with one setting |

---

## 1. Run it locally

You need **Node.js 22 or newer** (`node --version`) and a free **MongoDB Atlas** database.

### Step 1: Create the database (once, about 5 minutes)

1. Sign up at [mongodb.com/atlas](https://www.mongodb.com/cloud/atlas/register) and create a **free M0 cluster**.
2. *Database Access* → add a database user with a password.
3. *Network Access* → add your IP address (or `0.0.0.0/0` for a school project).
4. *Connect* → *Drivers* → copy the connection string.

### Step 2: Settings file

Copy `backend/.env.example` to `backend/.env` and fill in:

```
MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/sportspace?retryWrites=true&w=majority
SESSION_SECRET=any-long-random-sentence
BLOCKCHAIN_NETWORK=amoy
```

(Put `sportspace` after `.net/` so the data goes into a database called *sportspace*.)

### Step 3: Install and start

```bash
cd sportspace
```
```bash
npm run install:all
```
```bash
npm run dev
```

Open **http://localhost:5173**. `npm run dev` starts the Express API (port 3000) and the React app (port 5173) together. The first start fills the empty database with example data.

### Demo accounts

| Role  | Email                | Password    |
|-------|----------------------|-------------|
| User  | alex@example.com     | password123 |
| User  | sam@example.com      | password123 |
| Admin | admin@sportspace.com | admin123    |

### Other commands

| Command | What it does |
|---------|--------------|
| `npm run seed` | Deletes all data and inserts the example data again |
| `npm run compile:contract` | Compiles `contracts/SportSpaceBookings.sol` and writes the ABI to `shared/` |
| `npm run build` then `npm start` | Production mode: Express serves the built React app at http://localhost:3000 |

---

## 1b. Put it online for free (Render), no programming needed

1. Upload everything inside this `sportspace` folder to a GitHub repository (`render.yaml` must be at the top level). **Never upload `backend/.env`**: it contains the database password.
2. Go to [render.com](https://render.com) → **Get Started** → sign up **with GitHub**.
3. **New +** → **Blueprint** → choose the repository → **Connect**.
4. Render asks for **MONGODB_URI**: paste the MongoDB connection string (the one with the password). Click **Apply**.
5. Wait about 5 minutes for the build. Render shows a link like `https://sportspace-xxxx.onrender.com`. That's the website.

Notes: in MongoDB Atlas, **Network Access** must contain `0.0.0.0/0` so Render can connect. The free plan sleeps after 15 minutes without visitors, so the first visit afterwards takes about a minute to load.

---

## 2. Set up the blockchain part

The website works without the blockchain. Bookings are always saved in MongoDB. Recording on Polygon is an extra step on top.

1. Install **MetaMask** in your browser and create a wallet.
2. Get free test POL for **Polygon Amoy** from the [Polygon faucet](https://faucet.polygon.technology/).
3. Log in as the admin → **Admin** → **Blockchain** tab → **Deploy contract**.
   MetaMask switches to Amoy (or adds it) and asks you to approve. The backend checks the deployment and saves the contract address in MongoDB. No file editing or restart is needed.
4. Now any user can click **Record on Polygon Amoy** after booking, and the booking shows a link to the transaction on Polygonscan.

**Switching to Polygon mainnet:** set `BLOCKCHAIN_NETWORK=polygon` in `backend/.env`, restart, and deploy again from the Admin page with a wallet that has real POL. Every record and cancel transaction then costs a small amount of real POL.

> The backend **never** holds a private key or signs anything. Every transaction is approved by the user in their own wallet. The backend only *reads* the blockchain to check that a transaction really happened.

---

## 3. Project structure

```
sportspace/
├── package.json                 scripts: install:all, dev, build, start, seed, compile:contract
├── contracts/
│   ├── SportSpaceBookings.sol   the smart contract (Solidity)
│   └── compile.js               compiles it with solc
├── shared/
│   ├── SportSpaceBookings.abi.json   the ABI (used by backend AND frontend)
│   └── SportSpaceBookings.json       ABI + bytecode (needed to deploy)
├── backend/
│   ├── server.js                Express app: JSON, sessions, routes, error handler
│   ├── db.js                    connects to MongoDB, seeds an empty database
│   ├── seed.js                  example data
│   ├── .env.example             settings template
│   ├── models/                  Mongoose schemas: User, Facility, Trainer, Reservation, BlockedSlot, Setting
│   ├── middleware/auth.js       requireLogin, requireAdmin
│   ├── helpers/
│   │   ├── time.js              date/time rules
│   │   ├── slots.js             hourly slots and their status
│   │   └── blockchain.js        viem: slot keys, checking transactions, contract address
│   └── routes/                  auth.js, catalog.js, reservations.js, admin.js
└── frontend/
    ├── index.html, vite.config.js
    └── src/
        ├── main.jsx, App.jsx    start + page routes (React Router)
        ├── index.css            Tailwind + design tokens
        ├── api.js               apiRequest() with fetch
        ├── context/             AuthContext (login state), WalletContext (MetaMask + viem)
        ├── blockchain/          contract.js (ABI, chain), cancelReservation.js
        ├── components/          Header, Footer, cards, OnChainRecord, WalletButton, ui
        └── pages/               Home, Facilities, Trainers, Booking, Auth, MyBookings, admin/*
```

---

## 4. How the parts work together

```
 React (browser)                 Express API                    MongoDB          Polygon
 ───────────────                 ───────────                    ───────          ───────
 1. Confirm booking  ──POST /api/reservations──▶ check slot ──▶ save booking
                     ◀── reservation + slotKey ──
 2. Record on Polygon ── MetaMask: recordBooking(id, slotKey) ─────────────────▶ contract stores it
 3.                  ──POST /api/reservations/:id/blockchain { txHash }──▶
                                                 viem reads the receipt ◀────────── event BookingRecorded
                                                 checks id + slotKey ──▶ save txHash
                     ◀── "recorded" + Polygonscan link
```

1. **Frontend → backend:** every page calls `apiRequest()` (`src/api.js`), which uses `fetch()` and JSON. During development Vite forwards `/api` to Express, so the browser only sees one address and the login cookie just works.
2. **Backend → MongoDB:** routes use Mongoose models. Validation lives in the schemas (e.g. *Closing hour must be later than opening hour*), and errors become clear `400` messages.
3. **Frontend → blockchain:** `WalletContext` creates a viem *wallet client* on top of MetaMask, switches to the right network and calls the contract using the **ABI** from `shared/`.
4. **Backend → blockchain:** `helpers/blockchain.js` uses a viem *public client* to read the transaction receipt and decode the contract's event with the **same ABI**. Only when the booking id and slot key match does the backend save the transaction hash.

---

## 5. Double booking protection, at three levels

1. **Backend check:** before saving, the server recalculates the day's slots and refuses booked, closed or past ones.
2. **MongoDB unique index:** only one *confirmed* reservation may exist per facility/trainer, date and time:
   ```js
   reservationSchema.index(
     { facility: 1, bookingDate: 1, startTime: 1 },
     { unique: true, partialFilterExpression: { status: 'confirmed', facility: { $type: 'objectId' } } }
   );
   ```
   Cancelled bookings are ignored, so cancelling frees the slot while keeping the history.
3. **Smart contract:** `recordBooking` refuses a slot key that is already taken on-chain (`"Slot already booked on-chain"`), and `cancelBooking` frees it again.

The **slot key** is `keccak256("facility:<id>:<date>:<time>")`, computed by the backend, so frontend and contract always agree on what "the same slot" means.

---

## 6. The smart contract

`contracts/SportSpaceBookings.sol`:

| Function / event | Purpose |
|------------------|---------|
| `recordBooking(string bookingId, bytes32 slotKey)` | Saves who booked which slot. Rejects duplicates. |
| `cancelBooking(string bookingId)` | Only the booker or the owner (admin wallet) can cancel. Frees the slot. |
| `getBooking(string bookingId)` | Anyone can verify a booking. |
| `isSlotTaken(bytes32 slotKey)` | Is the slot held on-chain? |
| `event BookingRecorded`, `event BookingCancelled` | Read by the backend to verify transactions. |

The **ABI** is in `shared/SportSpaceBookings.abi.json`. After changing the `.sol` file, run `npm run compile:contract` and deploy again from the Admin page.

---

## 7. REST API

All requests and responses use JSON. Errors look like `{ "error": "Readable message" }`.

| Method | URL | Who | What |
|--------|-----|-----|------|
| POST | `/api/register` | anyone | `{ name, email, password }`, logs in straight away |
| POST | `/api/login` / `/api/logout` | anyone | log in / out |
| GET | `/api/me` | anyone | the logged-in user or `null` |
| GET | `/api/facilities` (`?category=tennis`), `/api/facilities/:id` | anyone | facilities |
| GET | `/api/trainers`, `/api/trainers/:id` | anyone | trainers |
| GET | `/api/availability?type=facility&id=…&date=YYYY-MM-DD` | anyone | slots: `available`, `booked`, `blocked`, `past` |
| GET | `/api/blockchain/config` | anyone | network, chain id, contract address |
| GET | `/api/my-bookings` | user | `{ upcoming, past }` |
| POST | `/api/reservations` | user | `{ type, id, date, startTime }`. The price is set by the server. |
| POST | `/api/reservations/:id/blockchain` | owner | `{ txHash }`: verify and save the on-chain record |
| DELETE | `/api/reservations/:id` | owner or admin | cancel; on-chain bookings need `{ cancelTxHash }` |
| GET | `/api/admin/reservations`, `/api/admin/users` | admin | lists |
| POST / PUT / DELETE | `/api/admin/facilities[/:id]`, `/api/admin/trainers[/:id]` | admin | CRUD |
| GET / POST / DELETE | `/api/admin/blocked-slots[/:id]` | admin | close / reopen slots |
| POST | `/api/admin/contract` | admin | `{ txHash }` of a deployment: verify and save the contract address |

Status codes: `200`, `201` created, `400` invalid input, `401` not logged in, `403` not allowed, `404` not found, `409` conflict (slot taken, duplicate email, deleting something that has bookings), `500`.

---

## 8. Security in simple terms

- Passwords are hashed with **bcrypt**. The hash is never sent to the browser.
- Login uses **sessions** stored in MongoDB (`connect-mongo`). The cookie is `httpOnly`, `sameSite: lax`, HTTPS-only when hosted, and regenerated at login.
- **Authorization is checked on the server** (`requireLogin`, `requireAdmin`, ownership checks). Hidden buttons are only cosmetic.
- The server recalculates availability and price, and checks every blockchain transaction itself. It never trusts what the browser says happened.
- No private keys on the server. Users sign in their own wallet.

---

## 9. Demo script

1. Homepage → **Explore Facilities** → filter *Tennis* → **Book Now**.
2. Pick tomorrow: some slots show *Booked*. Pick a free time → **Log in to book** → log in as `alex@example.com`. You come back with the same slot selected.
3. **Confirm booking** → **Record on Polygon Amoy** → approve in MetaMask → open the Polygonscan link.
4. **My Bookings** → **Cancel booking** → MetaMask cancels it on-chain → the slot is free again.
5. Log in as `admin@sportspace.com` → **Admin**: reservations with their on-chain status, add/edit a facility, close a slot, list users, and the **Blockchain** tab.
## Blockchain network

The project is built for Polygon. The network is chosen with
BLOCKCHAIN_NETWORK in backend/.env: "amoy" (testnet) or "polygon" (mainnet).
For mainnet, set BLOCKCHAIN_NETWORK=polygon and deploy the contract from the
Admin → Blockchain tab with a wallet that has POL.
