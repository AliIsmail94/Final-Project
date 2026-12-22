# ParkVision AI: back end 

Node.js + Express REST API on **SQL Server** (Express edition, queried with the `mssql` driver). It implements the server-side use cases behind the Flutter driver app and the React admin dashboard: sign-up and log in, plate registration and approval, gate decisions (entry, exit, low-confidence review), visit history, notifications and reports.

| Document | What is in it |
|---|---|
| [docs/API.md](docs/API.md) | Every endpoint with sample requests, responses and error codes |
| [docs/DATABASE.md](docs/DATABASE.md) | ERD-to-SQL mapping, **what changed from the ERD and why**, constraints, migrations |
| [docs/postman](docs/postman) | Postman collection (60 requests, 103 checks) and environment, for the CRUD screenshots |
| [docs/demo-output.txt](docs/demo-output.txt) | Recorded run of `scripts/demo.js` (27 steps, all as expected) |
| [db/migrations](db/migrations) | The schema, as ordered SQL migrations |
| [tests/api.test.js](tests/api.test.js) | 53 integration tests against a real database |

## Prerequisites

* Node.js 20 or newer (built and tested on 24).
* SQL Server 2019+ (Express is fine) reachable as `localhost\SQLEXPRESS`, and the **ODBC Driver 18 for SQL Server** (17 also works: set `DB_ODBC_DRIVER`). The default connection uses **Windows authentication**, so no database password exists anywhere in the project. To use a SQL login instead, set `DB_USER` and `DB_PASSWORD` in `.env`.

## Set up and run

```powershell
npm install
copy .env.example .env      # then put real random values in JWT_SECRET and GATE_API_KEY
npm run db:reset            # creates the database, applies the migrations, loads the demo data
npm start                   # http://localhost:4000/api/health
```

Generate secrets with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. The server refuses to start if `JWT_SECRET` is shorter than 32 characters or `GATE_API_KEY` shorter than 16.

| Command | Does |
|---|---|
| `npm run migrate` | Applies migrations that have not run yet (tracked in `schema_migrations`) |
| `npm run seed` | Loads the demo data into an empty database (does nothing if data exists) |
| `npm run db:reset` | Drops and rebuilds the `parkvision` database, then loads the demo data (refuses names without "parkvision") |
| `npm test` | Rebuilds a separate `parkvision_test` database and runs the 53 tests |
| `node scripts/demo.js` | Walks through the main flows against the running server (for the screencast) |

## Testing the CRUD calls in Postman

1. Start the API (`npm start`).
2. In Postman choose **Import** and select both files in [docs/postman](docs/postman): the collection and the environment. Pick the **ParkVision local** environment (top right).
3. Open the environment and paste the `GATE_API_KEY` value from your `.env` into `gate_key`.
4. Right-click the collection, **Run collection**, **Run**. Each request checks its own status code and response (60 requests, 103 checks). Run it again any time: it creates a fresh random user each run.

The folders follow the brief: authentication, rejected unauthorized actions (401/403), vehicle create / read / update / delete, admin review, gate events, account update / delete, adding sites. Open a single request and press **Send** for a one-request screenshot.

## Synthetic test accounts

All data below is invented. `npm run db:reset` loads the same dummy data the Week 9 driver app and admin dashboard show, so the apps can be connected later without changing what they display (`scripts/seed-demo.js`).

| Role | Log in with (e-mail or phone) | Password | State |
|---|---|---|---|
| admin | `admin@parkvision.test` | `Admin#2026` | One admin for all entities |
| driver | `john.doe@gmail.com` / `+96170123456` | `admin` | Plate `B 123456` **approved**, parked in LIU Beirut now |
| driver | `rami.s@gmail.com` / `+96178111222` | `rami1234` | Plate `G 554321` **approved**, left on 1 Dec |
| driver | `sara.h@gmail.com` / `+96171222333` | `sara1234` | Plate `G 554210` **pending** |
| driver | `omar.k@gmail.com` / `+96176444555` | `omar1234` | Plate `M 330987` **rejected** |

Seed sites: 3 entities (Lebanese International University, Cedar Grove Mall, Northgate Medical Center), 5 locations and 7 lots (500 slots). Every lot has an entry and an exit gate: lot 1 (LIU Beirut, 40 slots) has gate 1 (entry) and gate 2 (exit), lot 2 has gates 3 and 4, and so on. The seed also holds 3 visits, 5 gate events and 8 notifications from 30 Nov and 1 Dec.

The automated tests use their own small data set (`tests/seed.js`) in a separate database, `parkvision_test`, so running `npm test` never changes the demo data.

## How the rubric items are covered

| Requirement | Where |
|---|---|
| Database built from the ERD, changes documented | `db/migrations/*.sql`, [docs/DATABASE.md](docs/DATABASE.md) |
| Create / read / update / role-controlled routes | [docs/API.md](docs/API.md); code in `src/routes` and `src/services/gate.js` |
| Authentication and authorization | bcrypt password hashes, JWT (HS256, 1 h), `requireRole`, per-row ownership checks, `X-Gate-Key` for the gate device (`src/middleware.js`) |
| Server-side validation | zod schemas on every body, query string and path parameter (`src/validation.js`) |
| Parameterized queries | every value is a bound `@parameter` in `src/db.js`; no SQL is built from input |
| Structured errors | always `{ "error": "<code>", "message": "<text>", "details"? }`; unexpected errors return a generic 500 |
| Logging without sensitive data | JSON lines in `logs/api.log` (git-ignored): method, path, status, time, user id. No bodies, passwords, tokens, e-mails or typed logins (`src/logger.js`) |
| Secrets out of Git | `.env`, `logs/` and `node_modules/` are in `.gitignore`; `.env.example` holds placeholders only |
| Valid data persists, unauthorized actions rejected | tests plus [docs/demo-output.txt](docs/demo-output.txt) |

## Security notes

* Passwords: minimum 8 characters with a letter and a digit, stored only as bcrypt hashes (cost 10); the hash never appears in any response.
* Wrong password and unknown account return the identical 401, and take similar time (a dummy hash is compared).
* `role` is read from the signed token, never from the request body (sign-up always creates a driver).
* Drivers can only see their own vehicles, visits and notifications, and only the locations of their own entity.
* Helmet security headers, CORS limited to `CORS_ORIGIN`, 10 kb body limit, rate limit on sign-up and log in (20 per 15 minutes per IP).
* Race conditions are handled in SQL: a slot is taken with `UPDATE ... WHERE occupied_slots < total_slots`, and review decisions with `WHERE outcome = 'pending'`, so two requests can never overbook a lot or decide a review twice.
* Known limits for a real deployment: serve over HTTPS (the app is plain HTTP in development), keep tokens short-lived (no refresh tokens yet) and rotate `GATE_API_KEY` per gate.

## Project layout

```
src/app.js, server.js, config.js, db.js, logger.js, errors.js, middleware.js, validation.js, dto.js
src/routes/      auth, catalog (entities, locations, lots), driver, admin, gate
src/services/    gate.js  (entry/exit/review business rules, run inside transactions)
db/migrations/   001 tables, 002 integrity rules and indexes, 003 site details for the apps
scripts/         migrate, seed-demo (data in seed.json), demo
tests/           api.test.js, seed.js (test-only data)
```
