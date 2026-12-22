# ParkVision AI

Final-year project: a miniature parking gate that reads number plates with a camera,
opens for approved vehicles and tells drivers how many spaces are free.

| Folder | What it is |
|---|---|
| `parkvision_driver_app/` | Driver app (Flutter), storyboard screens 01–08 |
| `parkvision_admin_dashboard/frontend/` | Admin dashboard (React, Create React App), screens 09–14 |
| `parkvision_admin_dashboard/backend/` | Node.js + MySQL API (not built yet) |
| `docs/` | Week 9 implementation notes and the API contract |
| `fonts/` | Source font files (the apps embed their own copies) |
| `weekly progress/` | What was submitted each week: screenshots, APK, demo builds, per-week notes |

Read **[docs/IMPLEMENTATION_NOTES.md](docs/IMPLEMENTATION_NOTES.md)** first: it lists the
screens, the two user journeys, accessibility work and where we differ from the storyboard.

## Run the admin dashboard (about 2 minutes)

```
cd parkvision_admin_dashboard/frontend
npm install
npm start          # http://localhost:3000   (login: admin / admin)
npm run build      # static copy in build/ for a hosted demo
```

## Run the driver app

```
cd parkvision_driver_app
flutter pub get
flutter run        # Android emulator, phone, or: flutter run -d chrome
```

Dummy driver accounts are listed in `parkvision_driver_app/README.md`.
Both apps use local dummy lists shaped like the MySQL tables; nothing needs a server.

## Team and contributions

| Member | Contribution |
|---|---|
| _name_ | _e.g. driver app screens 01–08_ |
| _name_ | _e.g. admin dashboard screens 09–14_ |
| _name_ | _e.g. database, API contract_ |
