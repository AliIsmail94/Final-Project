# ParkVision AI · Week 9 implementation notes

Course: Week 9 · CLO 3 · Implement storyboard screens and user interactions.
Storyboard: `ParkVision_AI_Storyboard.pdf` (21 pages, screens 01–14 with their states).
Team: see the table in the root `README.md`.

## 1. Technology, structure, version control

| Part | Technology | Folder |
|---|---|---|
| Driver app | Flutter 3.38 (Material 3, Provider-style `AppState`) | `parkvision_driver_app/lib/{screens,widgets,models,state,data,theme}` |
| Admin dashboard | React 19, Create React App, react-router 7, plain CSS, MUI icons | `parkvision_admin_dashboard/frontend/src/{pages,components,context,data,styles,utils}` |
| Data | Dummy lists shaped like the MySQL tables, in one file per app | `data/dummy_data.dart`, `data/DummyData.js` |

Version control: one Git repository at the project root (`.gitignore` excludes build output,
`node_modules` and the course PDFs). Run `git init && git add . && git commit` once, then push to the
team's remote and put that link in the submission.

**Reusable components**

- Dashboard: `Layout`, `Sidebar`, `TopBar`, `Banner` (success / warning / error), `EmptyState`,
  `Modal` (focus-trapped dialog), `Plate`, `StatusChip`, `GateTag`, `LocationPicker`, `CameraPicker`,
  `CameraFeed`, `ReviewDialog`.
- Driver app: `common.dart` (status badge, banners, buttons), `entity_picker`, `location_selector`, `vehicle_form`.

## 2. Screens implemented (storyboard fidelity)

| Storyboard | Driver app (Flutter) | Admin dashboard (React) |
|---|---|---|
| 01 / 01a Log in, error | `login_screen.dart` | |
| 02 Sign up, 03 / 03a Register plate | `signup/signup_flow.dart`, `register_plate_screen.dart` | |
| 04 / 04a / 04b Home pending, approved, rejected | `home_screen.dart` | |
| 05 Gate notification | `notifications_screen.dart` | |
| 06 Free spaces (06a offline: see section 8) | `spaces_screen.dart` | |
| 07 / 07a History, empty | `history_screen.dart` | |
| 08 Profile and vehicles | `profile_screen.dart`, `change_entity_screen.dart` | |
| 09 Admin log in | | `pages/Login.js` |
| 10 / 10a Overview, low-confidence review | | `pages/Overview.js`, `components/ReviewDialog.js` |
| 11 / 11a / 11b Approvals, approved, empty | | `pages/Approvals.js` |
| 12 Vehicles | | `pages/Vehicles.js` |
| 13 / 13a Gate log, no results | | `pages/GateLog.js` |
| 14 Reports | | `pages/Reports.js` |

All 14 screens exist with their states, except 06a (offline) and loading states in the driver app (section 8). Navigation: bottom tabs (driver app) and sidebar
(dashboard), plus the top-bar search that opens Vehicles with the query filled in.

## 3. Forms, validation, feedback, states

| Form | Rules and messages |
|---|---|
| Admin log in | Both fields required: "Enter your username" / "Enter your password" (shown on blur or submit); wrong login: red banner "Incorrect username or password" + inline hint; button shows **Signing in…** while the request runs. |
| Reject plate (11) | Reason required; empty shows "Write a reason so the driver knows what to fix" and disables the button; **Rejecting…** while saving. |
| Low-confidence review (10a) | Corrected plate checked against the plate format ("Plate format not recognised (example: B 123456)"); live match banner (registered / pending / unknown); **Saving…** while the decision is sent. |
| Approve, Block / Unblock | Button shows **Approving… / Saving…** and is disabled during the request; a success or error banner follows. |
| Driver sign-up | Name 3+ characters, valid e-mail, phone 7+ digits, e-mail and phone not already used, password 8+ characters with a number. |
| Register plate (03 / 03a) | Plate format and required vehicle fields, with inline errors. |

Empty states: Approvals "You're all caught up", Gate log "no results" (13a), History 07a, Free spaces "No parking lots yet" / "No approved plate", camera
disconnected. Loading: every dashboard action that will become an API call
waits on `request()` in `src/utils/api.js` (600 ms stand-in; set `MOCK_LATENCY_MS = 0` to turn it off).

## 4. Accessibility and responsiveness

- Every input has a visible `<label>`; errors are linked with `aria-describedby`, `aria-invalid` and
  `aria-required`; error banners use `role="alert"`, others `role="status"`.
- Keyboard: all controls are native buttons / inputs; **skip link** to `#main`; visible `:focus-visible`
  ring; dialogs move focus in, keep Tab inside, close with Escape and return focus to the opener.
- Contrast: text colours use the darker `--sky-text` / `--warning-text` variants on white (the lighter
  brand colours are only used for fills).
- `prefers-reduced-motion` switches animation off. Status is never colour only (chips and banners carry text and icons).
- Responsive: dashboard breakpoints at 1100 / 900 / 640 px; at 375 px the sidebar collapses to icons and
  tables scroll inside their card with no page-level horizontal scroll (checked in the browser at 375×812 and 1024×768).
  The Flutter app uses scrollable single-column pages.

## 5. Two user journeys to demonstrate

**Journey A, new driver gets approved (both apps)**
1. Driver app → *Create an account* → pick entity (LIU) → name, e-mail, phone, password (try a weak password to see the error) → *Register plate* → Home shows **Pending** (04).
2. Dashboard → log in `admin / admin` (try an empty form and a wrong password first) → sidebar badge shows 1 → **Approvals** → *Approve* (button shows "Approving…") → green banner → empty state "You're all caught up".
3. Vehicles → search the plate → status **Approved**. (With the real server the driver's Home flips to 04a; today the two apps hold separate dummy data.)

**Journey B, administrator handles a rejected plate and a blocked car (dashboard)**
1. Log in → **Approvals** → *Reject* → leave the reason empty to see the error → pick a reason → *Reject plate* → red banner.
2. **Vehicles** → filter *Rejected* (that driver shows "Waiting for driver" until they resubmit) → *Block* an approved vehicle (red banner "will be denied at the gate", status chip turns Blocked) → *Unblock* it (green banner).
3. **Gate log** → filter by decision / search a plate → open a snapshot (dialog, Escape to close) → search a plate that does not exist to see 13a.

Driver-only alternative: log in as `sara.h@gmail.com / sara1234` (pending, empty history 07a) vs `john.doe@gmail.com / admin` (approved, visits, 04a).

## 6. Storyboard differences and reasons

| Storyboard (2 Dec) | Implemented | Reason |
|---|---|---|
| Sign-up has no organisation step (name, e-mail, phone, password, then plate) | Extra step: driver picks an **entity** (e.g. LIU); the **location** is chosen inside the app each day | Supervisor asked for Entity → Location → Parking lot; one plate approval covers all of an entity's locations. |
| Zones (A, B, C): "Zone B has the most free spaces", "By zone" list on Free spaces, zone bars on the dashboard Live Occupancy | Free spaces and occupancy are per **parking lot**; no zones | Zones postponed ("no need for now"); the ERD has no zones table. |
| 06a Offline: "Could not load live spaces. Check your internet connection." | Not built | With dummy data there is no network call that can fail; it comes with `GET /lots` (contract returns 503). |
| Low-confidence review has a live countdown "Auto-deny in 0:24" | Static label "Auto-deny after 30 s"; no timer in the browser | Auto-deny belongs to the server so it still works if no admin has the page open. |
| Overview "Live gate feed" shows a camera picture | Camera panel with a **Disconnected** state | The camera module is not integrated yet; the real feed arrives with the Node.js back end. |
| Sample data uses a real name ("Ali Ismail", "Good morning, Ali") | Neutral dummy accounts (John Doe, Sara Haddad ...) | Privacy: no real names in demo data. |
| States drawn only as static images; no loading or field-level feedback | Added "Saving…" loading states, per-field validation messages, focus handling, skip link | Required by this week's brief (feedback, loading, accessibility); not drawn in the storyboard. |
| Plate-read accuracy target | 80 % is only the gate-open threshold; overall target is above 90 % | Project decision after the storyboard. |

## 7. Mock data and reproducible demo

- No server is needed. Dashboard data resets on reload (admin session survives a refresh until the tab closes).
- Dashboard: `npm install`, `npm start`; or `npm run build` and serve `build/` from any static host
  (GitHub Pages / Netlify) for a demo link. Verified: `npm run build` compiles with no warnings.
- Driver app: `flutter analyze` reports no issues; `flutter run -d chrome` gives a browser demo.
- API contract for the future back end: `docs/API_CONTRACT.md`.

## 8. Known gaps (honest list)

- **06a Offline** is not built in the driver app: with dummy data there is no network to lose. It is added when the app calls `GET /lots` (the contract returns `503` for it).
- The **driver app has no loading spinners** yet (its log-in and sign-up run instantly on local data); the dashboard has them. They arrive with the same API seam.
- Driver-app form errors are inline text under each field; screen-reader labels (`Semantics`) exist only on the Free spaces bars so far.
- Dashboard and driver app do not share data, so Journey A's step 3 is shown on each side separately until the server exists.
- Team names and the repository / demo links in the README are placeholders for the team to fill.

## 9. Screenshots

Saved in `weekly progress/Week 9 Front End Implementation/screenshot and API contract (dummy_data)/screenshots/` (admin dashboard, 1280x800; one at 375x812), captured from the production build:
`09a-login-validation`, `09b-login-loading`, `09c-login-error`, `10-overview`, `11-approvals`, `11-reject-validation`,
`11-approve-loading`, `11a-approved-empty-state`, `12-vehicles`, `12-block-loading`, `12-blocked-banner`,
`13-gate-log`, `13a-gate-log-no-results`, `14-reports`, `12-mobile-375`.
Driver-app screenshots (01, 01a, 02, 03a, 04, 04a, 06, 07a) still need to be taken from the emulator.
