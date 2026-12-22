# Database: from the ERD to SQL Server

Source: `ERD updated/ParkVision_AI_ERD.pptx` (11 tables, 9 December 2026). All 11 tables, all columns, keys and relationships are built exactly as drawn; the migrations are `db/migrations/001_initial_schema.sql`, `002_integrity_rules_and_indexes.sql` and `003_site_details_for_the_apps.sql`. Applied migrations are recorded in the `schema_migrations` table.

```
entities 1──N locations 1──N parking_lots 1──N gates 1──N gate_events 1──0..1 manual_reviews
    │                              │                          │  ▲  ▲                    │
    0..1                           └──N visits ◄──────────────┘  │  └─ vehicles 0..1     └─ users (admin) 0..1
    N                                     ▲                      │
  users 1──N vehicles ─────────────────────┴── 1──N admin_actions (admin_id → users)
    └──N notifications
```

## Changes from the ERD (and why)

**1. Engine: MySQL to SQL Server.** The ERD names MySQL, but the development machine has SQL Server Express (and SSMS), so the schema was written in T-SQL. Nothing about the model changes; only types do:

| ERD | SQL Server | Note |
|---|---|---|
| `INT` auto-increment | `INT IDENTITY(1,1)` | |
| `VARCHAR(n)` | `NVARCHAR(n)` | Same lengths. NVARCHAR keeps Arabic names intact and avoids slow implicit conversions, because the driver sends text parameters as Unicode. |
| `ENUM(...)` | `NVARCHAR` + `CHECK (col IN (...))` | Same fixed values; the database rejects anything else. |
| `BOOLEAN` | `BIT` | |
| `DATETIME` | `DATETIME2(0)` | Defaults to `SYSUTCDATETIME()`: all times are stored in UTC. |
| `DATETIME(3)` | `DATETIME2(3)` | `gate_events.created_at/opened_at`, `manual_reviews.opened_at/decided_at` (millisecond precision for the 10-second target). |
| `DECIMAL(5,2)` | `DECIMAL(5,2)` | |

**2. Additions that the business rules needed** (all in migration 002 unless noted):

| Change | Reason |
|---|---|
| `manual_reviews.outcome` also allows `pending` (default) | The ERD lists `opened, denied, timed_out`, but a review exists for up to 30 seconds *before* anyone decides. `pending` is that state; it is also what the 30-second timer looks for. |
| `UQ_users_phone` (unique phone) | Drivers may log in with e-mail **or** phone, so a phone must identify one account. Every format is normalised before saving: `+961 70 123 456`, `070 123 456` and `70123456` are all stored as `+96170123456`, so logging in with any of them finds the same account. |
| `CK_users_entity_by_role` | BR-02 as a rule: a driver must have an entity, an admin must have none. |
| `CK_lots_slots` | `0 <= occupied_slots <= total_slots` and `total_slots > 0`, so a lot can never show a negative or over-full count. |
| `CK_visits_open_closed` | A visit is `open` with no exit time, or `closed` with an exit time that is not before the entry time. |
| `UX_visits_one_open_per_vehicle` (filtered unique index) | A car cannot be parked twice at once, even if two requests race. |
| `CK_events_confidence` | Confidence is 0 to 100. |
| `entities.type` (migration 003) | The driver app shows an icon and a label per entity (university, mall, hospital, residential, company). Constrained by a CHECK, default `company`. |
| `locations.office_phone`, `locations.office_email` (migration 003) | The app shows the parking office contact to a driver whose plate is rejected or blocked. Both nullable. |
| `parking_lots.description` (migration 003) | One line under each lot on the Spaces screen ("Near the main entrance"). Nullable. |
| Unique `(entity_id, name)` on locations, `(location_id, name)` on lots, `(lot_id, name)` on gates | No duplicate names inside the same parent. |
| Indexes | `gate_events.created_at` and the foreign-key columns named in the ERD's design decisions; `plate_number` is indexed by its unique constraint. |

**3. Behaviour the ERD left open, now decided in code:**

* `gate_events` is append-only except for one update: a row logged as `review` is changed to `opened` or `denied` (and `decided_by` to `admin` or `timeout`) when the review is resolved. The review row keeps the full history.
* Exit gates never create reviews (BR-05: the exit always opens). An exit with no open visit is stored with `visit_id = NULL` and reported as `flagged`.
* The reason a car is denied (`unregistered_plate`, `vehicle_blocked`, `lot_full`, ...) is returned by the API and logged, but not stored, because the ERD has no column for it. A `deny_reason` column would be a sensible later migration.
* Approve/reject sends a notification of type `approved`/`rejected`. Block/unblock only write `admin_actions` (there is no matching notification type in the ERD).

## Referential integrity

Every foreign key in the ERD exists as a real `FOREIGN KEY` (no cascading deletes: a parent cannot be removed while children exist, which keeps the audit trail in `admin_actions`, `gate_events` and `manual_reviews` intact). Optional links are nullable exactly where the ERD says `0..1`: `users.entity_id` (admins), `gate_events.vehicle_id` / `visit_id`, `manual_reviews.admin_id` (timeouts).

The tests also try to break these rules directly in SQL (`npm test`, "database enforces rules even if the API were bypassed").

## Reset and rebuild

```powershell
npm run db:reset     # drop, recreate, migrate, seed
```
