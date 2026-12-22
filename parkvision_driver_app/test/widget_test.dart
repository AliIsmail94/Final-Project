import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:parkvision_driver/main.dart';
import 'package:parkvision_driver/models/models.dart';
import 'package:parkvision_driver/screens/register_plate_screen.dart';
import 'package:parkvision_driver/state/app_state.dart';
import 'package:parkvision_driver/widgets/vehicle_form.dart';

void main() {
  group('plate format', () {
    test('accepts letter + digits and formats it', () {
      expect(AppState.isValidPlate('B 123456'), isTrue);
      expect(AppState.isValidPlate('b123456'), isTrue);
      expect(AppState.formatPlate('b123456'), 'B 123456');
    });

    test('car make/model and colour are required', () {
      TextEditingController c(String t) => TextEditingController(text: t);
      expect(VehicleForm.isValid(c('B 123456'), c(''), c('White')), isFalse);
      expect(VehicleForm.isValid(c('B 123456'), c('Toyota Corolla'), c('')), isFalse);
      expect(VehicleForm.isValid(c('B 123456'), c('Toyota Corolla'), c('White')), isTrue);
    });

    test('rejects the storyboard error example', () {
      expect(AppState.isValidPlate('B 12'), isFalse);
      expect(AppState.isValidPlate('123456'), isFalse);
    });
  });

  testWidgets('wrong password shows the error banner, email + password logs in',
      (tester) async {
    // A typical phone screen (411 x 914 logical pixels).
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 2.625;
    addTearDown(tester.view.reset);

    final state = AppState();
    await tester.pumpWidget(ParkVisionApp(state: state));

    final fields = find.byType(TextField);
    final logIn = find.widgetWithText(FilledButton, 'Log in');
    await tester.enterText(fields.at(0), 'john.doe@gmail.com');
    await tester.enterText(fields.at(1), 'wrong');
    await tester.ensureVisible(logIn);
    await tester.tap(logIn);
    await tester.pumpAndSettle();
    expect(find.text('Incorrect email or password. Please try again.'), findsOneWidget);

    await tester.enterText(fields.at(1), 'admin');
    await tester.ensureVisible(logIn);
    await tester.tap(logIn);
    await tester.pumpAndSettle();
    expect(state.isLoggedIn, isTrue);
    expect(find.text('B 123456'), findsWidgets);
    expect(find.text('Parking at Beirut'), findsWidgets);
  });

  test('log in with email or phone number, not a username', () {
    final state = AppState();
    expect(state.logIn('admin', 'admin'), isFalse);
    expect(state.logIn('JOHN.DOE@gmail.com', 'admin'), isTrue);
    for (final phone in ['+961 70 123 456', '70123456', '070 123 456', '0096170123456']) {
      expect(state.logIn(phone, 'admin'), isTrue, reason: phone);
    }
    expect(state.logIn('+961 70 123 456', 'wrong'), isFalse);
    expect(state.phoneTaken('70 123 456'), isTrue);
    expect(state.phoneTaken('71 999 888'), isFalse);
  });

  testWidgets('editing an approved vehicle without changes does not resubmit it',
      (tester) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 2.625;
    addTearDown(tester.view.reset);

    final state = AppState()..logIn('john.doe@gmail.com', 'admin');
    final vehicle = state.primaryVehicle!;
    await tester.pumpWidget(AppScope(
      state: state,
      child: MaterialApp(home: RegisterPlateScreen(vehicle: vehicle)),
    ));

    final button = find.widgetWithText(FilledButton, 'No changes to save');
    expect(button, findsOneWidget);
    expect(tester.widget<FilledButton>(button).onPressed, isNull);
    expect(vehicle.status, VehicleStatus.approved);

    await tester.enterText(find.byType(TextField).at(2), 'Black');
    await tester.pump();
    expect(find.widgetWithText(FilledButton, 'Save and resubmit'), findsOneWidget);
  });

  test('driver picks a location of their entity inside the app', () {
    final state = AppState();
    expect(state.logIn('john.doe@gmail.com', 'admin'), isTrue);
    expect(state.userEntity.shortName, 'LIU');
    expect(state.currentLocation.name, 'Beirut');

    final saida = state.userLocations.firstWhere((l) => l.name == 'Saida');
    state.selectLocation(saida.id);
    expect(state.currentLocation.name, 'Saida');
    expect(state.lotsFor(saida.id).map((l) => l.name), contains('Main parking lot'));
  });

  test('visits and notifications come from the lists, per user', () {
    final state = AppState();
    // Same gate events as the admin dashboard (fixed dates, like database rows).
    state.logIn('john.doe@gmail.com', 'admin');
    expect(state.userVisits.length, 2);
    expect(state.userVisits.first.entryTime, DateTime(2026, 12, 1, 9, 0)); // newest first
    expect(state.userVisits.first.isOpen, isTrue); // still parked
    expect(state.openVisit, same(state.userVisits.first));
    expect(state.lastVisit!.entryTime, DateTime(2026, 11, 30, 8, 20));
    expect(state.lastVisit!.exitTime, DateTime(2026, 11, 30, 8, 55));
    expect(state.unreadCount, 1); // today's "Gate opened"

    state.logIn('rami.s@gmail.com', 'rami1234');
    final stay = state.userVisits.single; // came in on 30 Nov, left on 1 Dec
    expect(stay.entryTime, DateTime(2026, 11, 30, 8, 40));
    expect(stay.exitTime, DateTime(2026, 12, 1, 8, 5));
    expect(state.openVisit, isNull);
    expect(state.unreadCount, 1); // "Visit ended"

    state.logIn('sara.h@gmail.com', 'sara1234');
    expect(state.userVisits, isEmpty);
    expect(state.primaryVehicle!.status, VehicleStatus.pending);
  });

  test('changing entity sends plates back to pending', () {
    final state = AppState();
    expect(state.logIn('076 444 555', 'omar1234'), isTrue); // by phone
    expect(state.primaryVehicle!.status, VehicleStatus.rejected);
    state.changeEntity(2);
    expect(state.userEntity.shortName, 'Cedar Grove');
    expect(state.currentLocation.entityId, 2);
    expect(state.primaryVehicle!.status, VehicleStatus.pending);
  });
}
