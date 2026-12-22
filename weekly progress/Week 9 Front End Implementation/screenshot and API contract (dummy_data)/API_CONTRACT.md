# ParkVision AI: API contract (draft for the Node.js + MySQL back end)

The front ends use dummy lists today. Each call below is already the single seam in
the code (`src/utils/api.js` and `DataContext.js` in the dashboard; `lib/state/app_state.dart`
in the driver app), so connecting the server means replacing those bodies with `axios` /
`http` calls. Field names follow the 11-table ERD (`ERD updated/`). JSON, UTF-8, times in ISO 8601.
Errors always look like `{ "error": "<machine code>", "message": "<text safe to show the user>" }`.

## Auth

| Call | Request | Success | Errors |
|---|---|---|---|
| `POST /auth/login` | `{ login, password }` (drivers: e-mail or phone; admin: username) | `200 { token, user }` | `401 invalid_credentials` |
| `POST /auth/signup` | `{ fullName, email, phone, password, entityId }` | `201 { token, user }` | `409 email_taken`, `409 phone_taken`, `422 weak_password` |

## Driver app

| Call | Purpose | Success | Errors |
|---|---|---|---|
| `GET /entities` | Sign-up picker | `200 [{ id, name }]` | |
| `GET /locations?entityId=` | Location picker inside the app | `200 [{ id, name }]` | |
| `GET /lots?locationId=` | Free spaces screen (06) | `200 [{ id, name, totalSlots, occupiedSlots }]` | `503` shows the offline state (06a) |
| `POST /vehicles` | Register plate (03) | `201 { id, status: "pending" }` | `409 plate_taken`, `422 invalid_plate` |
| `GET /me/vehicle` | Home status (04, 04a, 04b) | `200 { plateNumber, status, rejectionReason }` | |
| `GET /me/visits` | History (07), `[]` shows empty state 07a | `200 [{ lotId, enteredAt, exitedAt }]` | |
| `GET /me/notifications` | Gate notifications (05) | `200 [{ id, title, body, createdAt }]` | |

## Admin dashboard

| Call | Purpose | Success | Errors |
|---|---|---|---|
| `GET /admin/overview?locationId=` | Overview (10) | `200 { free, total, entriesToday, exitsToday, pending, openAlerts }` | |
| `GET /admin/vehicles?status=&q=` | Vehicles (12), Approvals (11) with `status=pending` | `200 [vehicle]` | |
| `PATCH /admin/vehicles/:id` | Approve `{status:"approved"}`, reject `{status:"rejected", rejectionReason}`, block / unblock | `200 vehicle` | `404`, `422 reason_required` |
| `GET /admin/gate-events?date=&decision=&q=` | Gate log (13); empty array shows 13a | `200 [{ id, time, gate, plateRead, confidence, decision, lotId }]` | |
| `POST /admin/gate-events/:id/review` | Low-confidence review (10a) `{ open: bool, correctedPlate? }` | `200 gateEvent` | `409 already_resolved` (the server auto-denies after 30 s) |
| `GET /admin/reports?from=&to=&locationId=` | Reports (14) | `200 { totals, perDay, accuracy }` | `422 bad_range` |

`vehicle` = `{ id, userId, plateNumber, makeModel, color, status: pending|approved|rejected|blocked, rejectionReason, createdAt }`.
