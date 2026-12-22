# ParkVision AI

Final-year project: a miniature parking gate that reads number plates with a camera,
opens for approved vehicles and tells drivers how many spaces are free.

| Folder | What it is |
|---|---|
| `parkvision_driver_app/` | Driver app (Flutter), storyboard screens 01–08 |
| `parkvision_admin_dashboard/frontend/` | Admin dashboard (React, Create React App), screens 09–14 |
| `parkvision_admin_dashboard/backend/` | Empty placeholder; the real API is the Week 11 back end (see below) |
| `weekly progress/Week 11 Backend/parkvision-api/` | Back end (Node.js + Express + SQL Server): auth, plates, gate logic, reports |
| `docs/` | Week 9 implementation notes and the API contract |
| `fonts/` | Source font files (the apps embed their own copies) |
| `weekly progress/` | What was submitted each week: screenshots, APK, demo builds, per-week notes |

Read **[docs/IMPLEMENTATION_NOTES.md](docs/IMPLEMENTATION_NOTES.md)** first: it lists the
screens, the two user journeys, accessibility work and where we differ from the storyboard.

## Run the admin dashboard (about 2 minutes)

```
cd parkvision_admin_dashboard/frontend
npm install
npm start          # http://localhost:3000   (dummy login: admin / admin)
npm run build      # static copy in build/ for a hosted demo
```

## Run the driver app

```
cd parkvision_driver_app
flutter pub get
flutter run        # Android emulator, phone, or: flutter run -d chrome
```

Dummy driver accounts are listed in `parkvision_driver_app/README.md`.
Both apps still use local dummy lists shaped like the database tables; nothing needs a server.
They are not connected to the back end yet (see the API contract in `docs/API_CONTRACT.md`).

## Run the back end (Week 11)

Needs Node.js 20+, SQL Server (Express is fine) and the ODBC Driver 18 for SQL Server.
Full instructions, the 11-table schema, API reference and test accounts are in
**[weekly progress/Week 11 Backend/parkvision-api/README.md](weekly%20progress/Week%2011%20Backend/parkvision-api/README.md)**.

```
cd "weekly progress/Week 11 Backend/parkvision-api"
npm install
copy .env.example .env      # then set JWT_SECRET and GATE_API_KEY to long random values
npm run db:reset            # create the database, apply migrations, load synthetic seed data
npm start                   # http://localhost:4000/api/health
npm test                    # 41 integration tests
```

Logging in: drivers use e-mail **or** phone number plus password; the admin also uses an e-mail
(`admin@parkvision.test` in the seed data), because the database has no username column.
The dashboard's `admin / admin` is dummy data that will change to an e-mail when it is connected.

Weekly submission material (screenshots, APK, demo builds) is kept in `weekly progress/`.

## Team and contributions

| Member | Contribution |
|---|---|
| _name_ | _e.g. driver app screens 01–08_ |
| _name_ | _e.g. admin dashboard screens 09–14_ |
| _name_ | _e.g. database, API contract_ |
