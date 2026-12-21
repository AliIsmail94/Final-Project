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

**Dummy accounts** (log in with the e-mail **or** the phone number):

| Login | Shows |
|---|---|
| `john.doe@gmail.com` or `70 123 456` / `admin` | Plate approved, 2 visits, one still parked (Home 04a) |
| `rami.s@gmail.com` or `78 111 222` / `rami1234` | Plate approved, stayed overnight and left this morning |
| `sara.h@gmail.com` or `71 222 333` / `sara1234` | Plate pending, no visits (Home 04, History 07a) |
| `omar.k@gmail.com` or `76 444 555` / `omar1234` | Plate rejected (Home 04b) |

"Create an account" adds a new user to the dummy lists until the app closes.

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

All data lives in **`lib/data/dummy_data.dart`**, one list per future database table
(`entities`, `locations`, `parkingLots`, `users`, `vehicles`, `visits`, `notifications`),
linked by ids the same way the MySQL tables will be. Nothing is simulated or randomised.
The numbers only change when the app writes to a list (sign-up, adding a vehicle, etc.).

`lib/state/app_state.dart` is the only code that touches those lists. To connect the server:
delete `dummy_data.dart` and turn each `AppState` method into an API call
(`logIn` → `POST /auth/login`, `lotsFor` → `GET /locations/:id/lots`, and so on).
The screens don't need to change.

Not built yet because they need the server: push notifications (05), and the offline
state (06a), which needs a real network request that can fail.

## Design

Colours and type follow storyboard page 5 (graphite, sky blue, success/warning/error).

Titles and headings use Space Grotesk, body text IBM Plex Sans, plates JetBrains Mono (all from the project folder).
