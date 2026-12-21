# ParkVision AI · Admin dashboard

React web dashboard (Create React App) for the parking administrator. Screens follow the
storyboard (09–14): Log in, Overview, Approvals, Vehicles, Gate log, Reports.

## Run it

From this `frontend` folder:

```
npm install
npm start
```

Opens on http://localhost:3000. Sign in with **admin / admin** (temporary, until the admins
table exists in the database).

## Where things are

- `src/pages` – one file per screen
- `src/components` – sidebar, top bar, plate, status chip, dialogs
- `src/context/DataContext.js` – the data and the admin's actions (approve, reject, block, review)
- `src/data/DummyData.js` – a few rows per future MySQL table; delete it when the Node.js API is connected
- `src/styles` – storyboard colours and fonts

Dummy data resets when the page is reloaded.
