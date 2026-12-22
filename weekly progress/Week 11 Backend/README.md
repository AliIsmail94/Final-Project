# Week 11: back end

This week turned the two apps' dummy lists into a real back end: a SQL Server database built
from the ERD, a Node.js + Express API with login, roles, validation and logging, and both
apps connected to it.

| What | Where |
|---|---|
| **One PDF with the schema, the migrations and the API documentation** | [ParkVision_Week11_Schema_and_API.pdf](ParkVision_Week11_Schema_and_API.pdf) |
| Database schema (all migrations in one file, for reading) | [database/schema.sql](database/schema.sql) |
| Migrations, in the order they run | [database/migrations](database/migrations) |
| What changed from the ERD and why | [database/DATABASE.md](database/DATABASE.md) |
| API reference: every endpoint, sample requests and responses, error codes | [api/API.md](api/API.md) |
| Postman collection and environment (60 requests, 103 checks) | [api/postman](api/postman) |
| Recorded run of the demo script (27 steps) | [api/demo-output.txt](api/demo-output.txt) |
| The code | [parkvision_admin_dashboard/backend](../../parkvision_admin_dashboard/backend) |
| Prerequisites, setup and the synthetic test accounts | [parkvision_admin_dashboard/backend/README.md](../../parkvision_admin_dashboard/backend/README.md) |

The copies of the documents in this folder are the ones in `parkvision_admin_dashboard/backend/docs`
and `db/migrations`, collected here for the submission.

## What was added to the two apps

Both apps now call the API instead of reading local lists (the call behind every screen is in
`parkvision_driver_app/README.md` and `parkvision_admin_dashboard/frontend/README.md`).

* **Driver app:** log in with e-mail or phone, sign up, add, edit and remove a vehicle, change entity,
  change password, delete the account, history, notifications, free spaces.
* **Admin dashboard:** log in with an e-mail, approvals (approve, reject), block and unblock, gate log,
  low-confidence reviews, reports, all from the database.

## Checks that were run

* 53 integration tests against a real database (`npm test`): all pass.
* Postman collection run with Newman: 60 requests, 103 checks, 0 failures.
* Demo script: 27 steps, every one as expected ([api/demo-output.txt](api/demo-output.txt)).
* Driver app: `flutter analyze` clean, 10 tests pass. Dashboard: production build compiles.
