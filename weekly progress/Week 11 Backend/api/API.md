# ParkVision AI: API reference

Base URL `http://localhost:4000/api`. JSON in and out, times in ISO 8601 UTC. Protected routes need `Authorization: Bearer <token>` (from sign-up or log in, valid 1 hour). The gate device uses `X-Gate-Key: <GATE_API_KEY>` instead.

**Errors** always look like this; `details` appears only for validation errors.

```json
{ "error": "validation_error", "message": "Some fields are missing or invalid.",
  "details": [ { "field": "email", "message": "Email is not valid" } ] }
```

| Status | Meaning |
|---|---|
| 400 | `validation_error` (bad or missing field), `invalid_json` |
| 401 | `unauthorized` (no token), `invalid_token` (bad/expired), `invalid_credentials`, `invalid_gate_key` |
| 403 | `forbidden`: signed in but the role or ownership does not allow it |
| 404 | `not_found` |
| 409 | conflict: `email_taken`, `phone_taken`, `plate_taken`, `entity_exists`, `invalid_transition`, `already_resolved`, `lot_full`, `already_inside`, `in_use` (vehicle has history, cannot be deleted), `vehicle_blocked`, `vehicle_inside`, `account_has_vehicles` |
| 413 | `payload_too_large` (over 10 kb) |
| 422 | valid shape but not allowed: `unknown_entity`, `reason_required`, `no_matching_vehicle`, `vehicle_not_approved`, `bad_range` |
| 429 | `too_many_requests` (sign-up/log-in, 20 per 15 min per IP) |
| 500 | `server_error`: generic text, the cause is only in the server log |

Roles: **public** = no token, **any** = any signed-in user, **driver**, **admin**, **gate** = gate key.

## Summary

| Method and path | Role | Purpose | Success |
|---|---|---|---|
| POST `/auth/signup` | public | Create a driver account | 201 |
| POST `/auth/login` | public | Log in with e-mail or phone | 200 |
| GET `/auth/me` | any | Current user | 200 |
| GET `/entities` | public | Sign-up picker | 200 |
| GET `/locations?entityId=` | any | Locations (drivers: own entity only) | 200 |
| GET `/lots?locationId=` | any | Free spaces (drivers must name a location of their own entity, else 400/403; the admin may leave `locationId` out to get every lot) | 200 |
| POST `/vehicles` | driver | Register a plate (starts `pending`) | 201 |
| GET `/me/vehicles`, `/me/vehicle` | driver | All vehicles, or the latest | 200 |
| PATCH `/vehicles/:id` | driver | Edit own vehicle (new plate or fixing a rejected one returns it to `pending`) | 200 |
| DELETE `/vehicles/:id` | driver | Delete own vehicle that has no history | 204 |
| PATCH `/me/profile` | driver | Change name or phone | 200 |
| PATCH `/me/password` | driver | Change password (current one required) | 200 |
| DELETE `/me` | driver | Delete own account (password required, no vehicles) | 204 |
| GET `/me/visits` | driver | Visit history | 200 |
| GET `/me/notifications` | driver | Notifications | 200 |
| PATCH `/me/notifications/read` | driver | Mark all as read | 200 |
| PATCH `/me/notifications/:id/read` | driver | Mark one as read | 200 |
| PATCH `/me/settings` | driver | Gate notifications on/off | 200 |
| PATCH `/me/entity` | driver | Change entity (plates return to `pending`) | 200 |
| GET `/admin/overview?locationId=` | admin | Dashboard numbers | 200 |
| GET `/admin/vehicles?status=&q=` | admin | Vehicles / approvals | 200 |
| PATCH `/admin/vehicles/:id` | admin | Approve, reject, block, unblock | 200 |
| GET `/admin/gate-events?date=&decision=&q=` | admin | Gate log | 200 |
| POST `/admin/gate-events/:id/review` | admin | Decide a low-confidence read | 200 |
| GET `/admin/reports?from=&to=&locationId=` | admin | Totals, per day, accuracy | 200 |
| POST `/admin/entities` (`name`, optional `type`), `/admin/locations` | admin | Add an entity or a location (renaming and deleting sites is not an admin-dashboard function) | 201 |
| GET `/admin/users?role=&q=` | admin | List users (never returns password hashes) | 200 |
| GET `/admin/gates` | admin | Every gate with its lot, direction, camera and online state | 200 |
| POST `/gate/events` | gate | Report one car at a gate, get the decision | 201 |
| GET `/health` | public | Liveness | 200 |

List endpoints that can grow accept `limit` (1 to 200, default 50) and `offset`.

## Authentication

### POST /auth/signup
Always creates a **driver**; any `role` field in the body is ignored. Password: 8 to 72 characters with a letter and a digit. Phone: 7 to 15 digits, optional `+`, spaces allowed.

```http
POST /api/auth/signup
{ "fullName": "Test Driver", "email": "t.driver@example.test", "phone": "+961 70 123 456",
  "password": "Sup3rSecret", "entityId": 1 }
```
```http
201 Created
{ "token": "eyJhbGciOi...", "user": { "id": 4, "fullName": "Test Driver", "email": "t.driver@example.test",
  "phone": "+96170123456", "role": "driver", "entityId": 1, "entityName": "LIU", "notifyGate": true } }
```
Errors: `400 validation_error` (empty name, bad e-mail, weak password...), `409 email_taken`, `409 phone_taken`, `422 unknown_entity`.

### POST /auth/login
```http
POST /api/auth/login
{ "login": "john.doe@gmail.com", "password": "admin" }
```
`200 { token, user }`. `login` is the e-mail or the phone number. Wrong password and unknown account both return `401 invalid_credentials` with the same message.

## Driver

### POST /vehicles
```http
POST /api/vehicles           Authorization: Bearer <driver token>
{ "plateNumber": "b 123456", "makeModel": "Toyota Corolla", "color": "White" }
```
```http
201 Created
{ "id": 3, "userId": 4, "plateNumber": "B 123456", "makeModel": "Toyota Corolla", "color": "White",
  "status": "pending", "rejectionReason": null, "createdAt": "2026-12-22T11:45:07.000Z" }
```
The plate is stored upper case with single spaces (3 to 15 letters, digits, spaces or dashes). Errors: `400` (empty/invalid plate), `401`, `403` (admin token), `409 plate_taken`.

### PATCH /vehicles/:id and DELETE /vehicles/:id
`PATCH { "color": "Green" }` changes details and keeps the status. Sending a different `plateNumber`, or editing a `rejected` vehicle, sets the status back to `pending` and clears the rejection reason, so the admin checks it again. Blocked vehicles (`409 vehicle_blocked`) and cars currently parked (`409 vehicle_inside`) cannot be changed. `DELETE` returns `204`; a vehicle with visits, gate events or admin decisions is part of the audit trail and returns `409 in_use`. Another driver's vehicle is always `404`.

### GET /me/visits
```json
[ { "id": 1, "plateNumber": "B 123456", "location": "Beirut", "locationId": 1, "lot": "Main parking lot", "lotId": 1,
    "enteredAt": "2026-12-22T11:45:07.000Z", "exitedAt": null, "durationMin": null, "status": "open",
    "entryGate": "Gate 1 · Entry", "exitGate": null, "confidence": 95 } ]
```
Only the signed-in driver's own vehicles are returned. An empty list `[]` is the "no visits yet" state.

### GET /me/notifications
`[ { "id": 1, "type": "approved", "title": "Plate approved", "body": "Your plate B 123456 is approved.", "isRead": false, "createdAt": "..." } ]`. Types: `entry`, `exit`, `approved`, `rejected`. Entry/exit messages are skipped when `notifyGate` is off.

### PATCH /me/password
`{ "currentPassword": "...", "newPassword": "..." }` returns `200 { "changed": true }`. A wrong current password is `401 invalid_credentials`; a new password that breaks the sign-up rule (8+ characters with a number) is `400`.

### PATCH /me/notifications/read
Marks every unread notification of the signed-in driver as read: `200 { "updated": 3 }`.

### PATCH /me/entity
`{ "entityId": 2 }` returns `200 { "entityId": 2, "vehiclesReset": 1 }`: every approved or rejected plate goes back to `pending` (blocked stays blocked). Unknown entity: `422`.

## Admin

### PATCH /admin/vehicles/:id
```http
PATCH /api/admin/vehicles/3      Authorization: Bearer <admin token>
{ "status": "rejected", "rejectionReason": "Plate photo unreadable" }
```
Allowed moves (anything else is `409 invalid_transition`):

| From | To | Recorded in `admin_actions` as |
|---|---|---|
| pending | approved | approve (driver is notified) |
| pending | rejected | reject (`rejectionReason` required, else `422 reason_required`; driver is notified) |
| approved | blocked | block |
| blocked | approved | unblock |

The status change, the `admin_actions` row and the notification are one transaction. Errors: `403` for a driver, `404` unknown vehicle.

### POST /admin/gate-events/:id/review
Decides a low-confidence read still waiting for review.
```http
POST /api/admin/gate-events/3/review
{ "open": true, "correctedPlate": "B 123456" }
```
`200 { "eventId": 3, "decision": "opened", "visitId": 2 }` or `{ "decision": "denied" }`. Opening needs an approved vehicle matching the (corrected) plate: `422 no_matching_vehicle` / `vehicle_not_approved`, `409 lot_full`. If it was already decided or the 30 seconds passed (the server then denies it itself), the answer is `409 already_resolved`.

### GET /admin/overview
`{ "free": 31, "total": 32, "entriesToday": 2, "exitsToday": 1, "pending": 1, "openAlerts": 0 }`. "Today" is the UTC day.

### GET /admin/gate-events
`date=YYYY-MM-DD`, `decision=opened|denied|review`, `q=<part of plate>`.
`[ { "id": 4, "time": "...", "openedAt": "...", "gate": "Exit gate", "direction": "exit", "lotId": 1, "plateRead": "D 906360", "confidence": 90, "decision": "opened", "decidedBy": "auto", "vehicleId": 3, "reviewOutcome": null } ]`

### GET /admin/reports?from=2026-12-01&to=2026-12-22
```json
{ "range": { "from": "2026-12-01", "to": "2026-12-22" },
  "totals": { "events": 4, "entries": 2, "exits": 1, "denied": 1, "reviewed": 1 },
  "perDay": [ { "date": "2026-12-22", "entries": 2, "exits": 1 } ],
  "accuracy": { "reads": 4, "confident": 3, "averageConfidence": 85.0, "confidentShare": 75.0 } }
```
`422 bad_range` if `from` is after `to` or the range is over 366 days; `400` for missing or malformed dates.

## Gate device

### POST /gate/events
Called by the plate-recognition service for every car it sees. Header `X-Gate-Key` is required (`401 invalid_gate_key` otherwise).

```http
POST /api/gate/events        X-Gate-Key: <GATE_API_KEY>
{ "gateId": 1, "plateRead": "B 123456", "confidence": 93.4, "snapshotKey": "snapshots/2026/12/22/abc.jpg" }
```
`plateRead` and `confidence` may be `null` when no plate was found. `snapshotKey` is required (BR-09).

| Gate | Situation | Result |
|---|---|---|
| entry | approved plate, confidence >= 80, free slot, not already inside | `201 { "decision": "opened", "visitId": 1 }`: visit created, slot taken, driver notified |
| entry | plate unknown / `pending` / `rejected` / `blocked` | `decision: "denied"`, `reason: unregistered_plate` or `vehicle_<status>` |
| entry | lot full / car already inside | `decision: "denied"`, `reason: lot_full` / `already_inside` |
| entry | confidence < 80 or no plate | `decision: "review"` with `reviewId` and `timeoutSeconds: 30`; never opened automatically |
| exit | always | `decision: "opened"`; the visit is closed, duration stored, slot freed; if no open visit exists, `flagged: true` |

Errors: `400` (confidence outside 0 to 100, missing snapshot key), `404` unknown gate.

## Differences from the Week 9 draft contract

* All paths start with `/api`; the driver-app and dashboard seams (`api.js`, `app_state.dart`) only need that prefix and the token header.
* Validation failures are `400 validation_error` with a `details` list (the draft used `422 weak_password` / `invalid_plate`).
* Admin signs in with an e-mail (`admin@parkvision.test`) because `users.email` is the unique login in the ERD; the draft's bare `admin` username does not exist in the schema.
* Added: `/auth/me`, `/me/vehicles`, `/me/settings`, `/me/entity`, `/admin/entities`, `/admin/locations` and the gate endpoint `POST /gate/events`.
