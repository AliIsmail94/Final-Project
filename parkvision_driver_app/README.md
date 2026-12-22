# ParkVision AI: driver app (Flutter)

The driver app from the storyboard (screens 01–08). A driver signs up for one
**entity** (e.g. LIU), then chooses inside the app which **location** they are parking at
(Beirut, Tripoli, Saida, ...) and sees that location's **parking lots**.

## Open and run

1. Android Studio → **Open** → choose this `parkvision_driver_app` folder.
   (Install the *Flutter* and *Dart* plugins if Android Studio asks.)
2. Pick the `Medium_Phone` emulator (or a phone with USB debugging) and press **Run**.

From a terminal:

```
flutter pub get
flutter run
```

The app needs the back end running (`parkvision_admin_dashboard/backend`, see its README).
Start it first, then run the app. Where the app looks for the server:

| Where the app runs | Address used |
|---|---|
| Android emulator | `http://10.0.2.2:4000/api` (the computer running the emulator) |
| Chrome, Windows, iOS simulator | `http://localhost:4000/api` |
| A real phone | `flutter run --dart-define=API_URL=http://<computer-ip>:4000/api` (same Wi-Fi) |

**Demo accounts** (loaded by `npm run db:reset` in the back end; log in with the e-mail **or** the phone number):

| Login | Shows |
|---|---|
| `john.doe@gmail.com` or `70 123 456` / `admin` | Plate approved, 2 visits, one still parked (Home 04a) |
| `rami.s@gmail.com` or `78 111 222` / `rami1234` | Plate approved, stayed overnight and left this morning |
| `sara.h@gmail.com` or `71 222 333` / `sara1234` | Plate pending, no visits (Home 04, History 07a) |
| `omar.k@gmail.com` or `76 444 555` / `omar1234` | Plate rejected (Home 04b) |

"Create an account" creates a real account in the database, and the plate you register
shows up in the admin dashboard's Approvals page.

## Screens

| Storyboard | File | Notes |
|---|---|---|
| 01 / 01a Log in | `lib/screens/login_screen.dart` | Red banner and field on wrong details |
| 02 → 03 Sign up | `lib/screens/signup/signup_flow.dart` | **Now 3 steps:** details → entity → vehicle |
| 03 / 03a Register plate | `lib/screens/register_plate_screen.dart`, `lib/widgets/vehicle_form.dart` | Plate preview, format check (`B 123456`) |
| 04 / 04a / 04b Home | `lib/screens/home_screen.dart` | Pending / approved / rejected, location switcher, free spaces at that location |
| 06 / 06a Free spaces | `lib/screens/spaces_screen.dart` | Lots of the chosen location (06a offline state returns with the server) |
| 07 / 07a History | `lib/screens/history_screen.dart` | Week / month / all filter, tap for details |
| 08 Profile | `lib/screens/profile_screen.dart` | Entity (change), vehicles, settings |
| — Entity / location | `lib/widgets/entity_picker.dart`, `lib/widgets/location_selector.dart`, `lib/screens/change_entity_screen.dart` | Entity at sign-up, location any time in the app |
| — Notifications | `lib/screens/notifications_screen.dart` | Opened from the bell |

## Data

Nothing is stored in the app. `lib/state/app_state.dart` is the only code that talks to the server
(through `lib/data/api_client.dart`); each method names the endpoint it calls:

| In the app | API call |
|---|---|
| Log in (e-mail or phone) | `POST /auth/login` |
| Create an account and first plate | `POST /auth/signup`, `POST /vehicles` |
| Entities at sign-up | `GET /entities` |
| Locations and parking lots, free spaces every 10 s | `GET /locations`, `GET /lots?locationId=` |
| Add / edit / remove a vehicle | `POST /vehicles`, `PATCH /vehicles/:id`, `DELETE /vehicles/:id` |
| Visit history | `GET /me/visits` |
| Notifications, mark all read | `GET /me/notifications`, `PATCH /me/notifications/read` |
| Gate notifications switch | `PATCH /me/settings` |
| Change entity | `PATCH /me/entity` |
| Change password | `PATCH /me/password` |
| Delete account | `DELETE /me` |

The app refreshes its data every 15 seconds, so an approval made in the dashboard appears
without reopening the app. When the server cannot be reached the screens show a message
instead of crashing. The full request and response shapes are in
`parkvision_admin_dashboard/backend/docs/API.md`.

Tests (`flutter test`) run against a fake server that returns the same JSON, so they need no network.

## Design

Colours and type follow storyboard page 5 (graphite, sky blue, success/warning/error).

Titles and headings use Space Grotesk, body text IBM Plex Sans, plates JetBrains Mono (all from the project folder).
