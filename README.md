# ParkVision AI

Final-year project: a miniature parking gate that reads number plates with a camera,
opens for approved vehicles and tells drivers how many spaces are free.

| Folder | What it is |
|---|---|
| `parkvision_driver_app/` | Driver app (Flutter), storyboard screens 01–08 |
| `parkvision_admin_dashboard/frontend/` | Admin dashboard (React, Create React App), screens 09–14 |
| `parkvision_admin_dashboard/backend/` | The back end both apps use (Node.js + Express + SQL Server): auth, plates, gate logic, reports |
| `docs/` | Week 9 implementation notes and the API contract |
| `fonts/` | Source font files (the apps embed their own copies) |
| `weekly progress/` | What was submitted each week: Week 9 screenshots, APK and demo builds; Week 11 database schema, migrations and API documentation |

Read **[docs/IMPLEMENTATION_NOTES.md](docs/IMPLEMENTATION_NOTES.md)** first: it lists the
screens, the two user journeys, accessibility work and where we differ from the storyboard.

## How the pieces connect

```
Flutter driver app ──┐                                    ┌── SQL Server (11 tables)
                     ├── HTTPS/JSON ── Express API ───────┤
React admin dashboard┘   (:4000/api)    (JWT + roles)      └── logs/api.log
                                              ▲
                          plate-recognition service + gate controller (X-Gate-Key)
```

A driver registers a plate in the app, the admin approves it in the dashboard, and the gate
opens for it: all three read and write the same database.

## Run everything (about 10 minutes the first time)

**1. Back end** — needs Node.js 20+, SQL Server (Express is fine) and the ODBC Driver 18 for SQL Server.

```
cd parkvision_admin_dashboard/backend
npm install
copy .env.example .env      # then set JWT_SECRET and GATE_API_KEY to long random values
npm run db:reset            # create the database, apply the migrations, load the demo data
npm start                   # http://localhost:4000/api/health
npm test                    # 53 integration tests
```

**2. Admin dashboard**

```
cd parkvision_admin_dashboard/frontend
npm install
npm start                   # http://localhost:3000   (log in as admin@parkvision.test, see the back end README)
```

**3. Driver app**

```
cd parkvision_driver_app
flutter pub get
flutter run                 # the Android emulator reaches the back end at 10.0.2.2:4000 by itself
```

Demo accounts for both apps are in the back end README. Drivers log in with an e-mail **or** a
phone number; the admin logs in with an e-mail, because the database has no username column.

## Week 11 submission

The database schema, the migrations and the API documentation are collected in
**[weekly progress/Week 11 Backend](weekly%20progress/Week%2011%20Backend)**, together with
one PDF of the schema and the API reference, the Postman collection and the recorded demo run.
