# ParkVision AI · Admin dashboard

React web dashboard (Create React App) for the parking administrator. Screens follow the
storyboard (09–14): Log in, Overview, Approvals, Vehicles, Gate log, Reports.

## Run it

The dashboard reads and writes the real database through the back end, so start that first
(`parkvision_admin_dashboard/backend`, see its README: `npm run db:reset`, then `npm start`).

From this `frontend` folder:

```
npm install
npm start
```

Opens on http://localhost:3000. Sign in with the admin e-mail from the seed data
(`admin@parkvision.test`, password in the back end README). The back end address is
`http://localhost:4000/api`; to use another one, set `REACT_APP_API_URL` before `npm start`
or `npm run build`.

## Where things are

- `src/pages` – one file per screen
- `src/components` – sidebar, top bar, plate, status chip, dialogs
- `src/utils/api.js` – the axios client: adds the login token, sends you back to Log in when it expires
- `src/context/AuthContext.js` – log in (`POST /auth/login`, admins only) and the session
- `src/context/DataContext.js` – loads the lists from the API every 5 seconds and runs the admin's actions
  (approve, reject, block and unblock: `PATCH /admin/vehicles/:id`; low-confidence reads: `POST /admin/gate-events/:id/review`)
- `src/styles` – storyboard colours and fonts

When the server is stopped the dashboard shows a banner and keeps the last data it loaded.

The live demo link kept for the Week 9 submission is a separate build of the screens with built-in sample data.
