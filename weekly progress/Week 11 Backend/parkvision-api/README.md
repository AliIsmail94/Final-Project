# ParkVision AI: back end (Week 11)

Node.js + Express REST API on **SQL Server** (Express edition, queried with the `mssql` driver). It implements the server-side use cases behind the Flutter driver app and the React admin dashboard: sign-up and log in, plate registration and approval, gate decisions (entry, exit, low-confidence review), visit history, notifications and reports.

| Document | What is in it |
|---|---|
| [docs/API.md](docs/API.md) | Every endpoint with sample requests, responses and error codes |
| [docs/DATABASE.md](docs/DATABASE.md) | ERD-to-SQL mapping, **what changed from the ERD and why**, constraints, migrations |
| [docs/demo-output.txt](docs/demo-output.txt) | Recorded run of `scripts/demo.js` (27 steps, all as expected) |
| [db/migrations](db/migrations) | The schema, as ordered SQL migrations |
| [tests/api.test.js](tests/api.test.js) | 41 integration tests against a real database |

## Prerequisites

* Node.js 20 or newer (built and tested on 24).
* SQL Server 2019+ (Express is fine) reachable as `localhost\SQLEXPRESS`, and the **ODBC Driver 18 for SQL Server** (17 also works: set `DB_ODBC_DRIVER`). The default connection uses **Windows authentication**, so no database password exists anywhere in the project. To use a SQL login instead, set `DB_USER` and `DB_PASSWORD` in `.env`.

## Set up and run

```powershell
npm install
copy .env.example .env      # then put real random values in JWT_SECRET and GATE_API_KEY
npm run db:reset            # creates the database, applies the migrations, loads synthetic seed data
npm start                   # http://localhost:4000/api/health
```

Generate secrets with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. The server refuses to start if `JWT_SECRET` is shorter than 32 characters or `GATE_API_KEY` shorter than 16.

| Command | Does |
|---|---|
| `npm run migrate` | Applies migrations that have not run yet (tracked in `schema_migrations`) |
| `npm run seed` | Loads the synthetic data (skips what already exists) |
| `npm run db:reset` | Drops and rebuilds the `parkvision` database, then seeds it (refuses names without "parkvision") |
| `npm test` | Rebuilds a separate `parkvision_test` database and runs the 41 tests |
| `node scripts/demo.js` | Walks through the main flows against the running server (for the screencast) |

## Synthetic test accounts

All data below is invented and created only by `scripts/seed.js`.

| Role | Log in with | Password | Notes |
|---|---|---|---|
| admin | `admin@parkvision.test` | `Admin#2026` | One admin for all entities |
| driver | `driver1@parkvision.test` (or `+96170000002`) | `Driver#2026` | Entity LIU, plate `B 123456` is **approved** |
| driver | `driver2@parkvision.test` (or `+96170000003`) | `Driver#2026` | Entity LIU, plate `T 987654` is **pending** |

Seed sites: entity **LIU** (locations Beirut: 20 slots, Tripoli: 10 slots) and entity **Demo Company** (Head Office, 2 slots, handy for testing a full lot). Gate ids after a reset: entry gates 1 to 3, exit gates 4 to 6 (Beirut, Tripoli, Head Office).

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
db/migrations/   001 tables, 002 integrity rules and indexes
scripts/         migrate, seed, demo
tests/           api.test.js
```
