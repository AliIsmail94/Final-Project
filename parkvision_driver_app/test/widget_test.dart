import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:parkvision_driver/data/api_client.dart';
import 'package:parkvision_driver/main.dart';
import 'package:parkvision_driver/models/models.dart';
import 'package:parkvision_driver/screens/register_plate_screen.dart';
import 'package:parkvision_driver/state/app_state.dart';
import 'package:parkvision_driver/widgets/vehicle_form.dart';

/// A stand-in for the back end: the same JSON shapes as docs/API.md, so the app
/// can be tested without a server.
class FakeServer {
  final calls = <String>[];
  var vehicleStatus = 'approved';
  var entityId = 1;

  http.Client get client => MockClient((request) async {
        final path = request.url.path.replaceFirst('/api', '');
        calls.add('${request.method} $path${request.url.hasQuery ? '?${request.url.query}' : ''}');
        http.Response json(Object body, [int status = 200]) => http.Response(
            jsonEncode(body), status, headers: {'content-type': 'application/json'});

        final user = {
          'id': 1, 'fullName': 'John Doe', 'email': 'john.doe@gmail.com',
          'phone': '+96170123456', 'role': 'driver', 'entityId': entityId,
          'notifyGate': true,
        };
        switch ('${request.method} $path') {
          case 'POST /auth/login':
            final body = jsonDecode(request.body) as Map<String, dynamic>;
            return body['password'] == 'admin'
                ? json({'token': 'tok', 'user': user})
                : json({'error': 'invalid_credentials', 'message': 'Wrong e-mail, phone or password.'}, 401);
          case 'GET /auth/me':
            return json(user);
          case 'GET /entities':
            return json([
              {'id': 1, 'name': 'Lebanese International University', 'type': 'university'},
              {'id': 2, 'name': 'Cedar Grove', 'type': 'mall'},
            ]);
          case 'GET /locations':
            return json([
              {'id': 1, 'entityId': 1, 'name': 'Beirut', 'officePhone': '+961 1 000 001', 'officeEmail': 'a@example.com'},
              {'id': 2, 'entityId': 1, 'name': 'Saida', 'officePhone': null, 'officeEmail': null},
            ]);
          case 'GET /lots':
            return json([
              {'id': 1, 'locationId': 1, 'name': 'Main parking lot', 'description': 'Near the gate',
               'totalSlots': 100, 'occupiedSlots': 40, 'updatedAt': '2026-12-01T09:00:00Z'},
            ]);
          case 'GET /me/vehicles':
            return json([
              {'id': 7, 'userId': 1, 'plateNumber': 'B 123456', 'makeModel': 'Toyota Corolla',
               'color': 'White', 'status': vehicleStatus, 'rejectionReason': null,
               'createdAt': '2026-11-01T10:00:00Z'},
            ]);
          case 'GET /me/visits':
            return json([
              {'id': 1, 'plateNumber': 'B 123456', 'location': 'Beirut', 'locationId': 1, 'lot': 'Main parking lot',
               'lotId': 1, 'enteredAt': '2026-12-01T09:00:00Z', 'exitedAt': null, 'durationMin': null,
               'status': 'open', 'entryGate': 'Gate 1 · Entry', 'exitGate': null, 'confidence': 96},
            ]);
          case 'GET /me/notifications':
            return json([
              {'id': 1, 'type': 'entry', 'title': 'Gate opened', 'body': 'Welcome', 'isRead': false,
               'createdAt': '2026-12-01T09:00:05Z'},
            ]);
          case 'PATCH /me/notifications/read':
            return json({'updated': 1});
          case 'PATCH /me/entity':
            entityId = (jsonDecode(request.body) as Map)['entityId'] as int;
            vehicleStatus = 'pending';
            return json({'entityId': entityId, 'vehiclesReset': 1});
          case 'PATCH /vehicles/7':
            vehicleStatus = 'pending';
            return json({'id': 7});
          case 'DELETE /vehicles/7':
            return http.Response('', 204);
        }
        return json({'error': 'not_found', 'message': 'No such route.'}, 404);
      });
}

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

  AppState newState(FakeServer server) => AppState(api: ApiClient(client: server.client));

  testWidgets('wrong password shows the server message, email + password logs in',
      (tester) async {
    // A typical phone screen (411 x 914 logical pixels).
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 2.625;
    addTearDown(tester.view.reset);

    final state = newState(FakeServer());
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
    state.logOut(); // stops the refresh timer
  });

  test('log in sends the identifier as typed (the server accepts e-mail or phone)', () async {
    final server = FakeServer();
    final state = newState(server);
    await expectLater(state.logIn('admin', 'wrong'), throwsA(isA<ApiException>()));
    expect(state.isLoggedIn, isFalse);
    await state.logIn('+961 70 123 456', 'admin');
    expect(state.isLoggedIn, isTrue);
    expect(state.user!.fullName, 'John Doe');
    expect(server.calls, containsAll(['POST /auth/login', 'GET /me/vehicles', 'GET /me/visits?limit=200']));
    state.logOut();
  });

  test('a network failure becomes a NetworkException, not a crash', () async {
    final state = AppState(
        api: ApiClient(client: MockClient((_) async => throw http.ClientException('down'))));
    await expectLater(state.logIn('john.doe@gmail.com', 'admin'), throwsA(isA<NetworkException>()));
    expect(await state.loadEntities(), isFalse);
    expect(state.offline, isTrue);
  });

  testWidgets('editing an approved vehicle without changes does not resubmit it',
      (tester) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 2.625;
    addTearDown(tester.view.reset);

    final server = FakeServer();
    final state = newState(server);
    await tester.runAsync(() => state.logIn('john.doe@gmail.com', 'admin'));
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
    state.logOut();
  });

  test('driver picks a location of their entity inside the app', () async {
    final state = newState(FakeServer());
    await state.loadEntities();
    await state.logIn('john.doe@gmail.com', 'admin');
    expect(state.userEntity.shortName, 'LIU');
    expect(state.currentLocation.name, 'Beirut');

    final saida = state.userLocations.firstWhere((l) => l.name == 'Saida');
    state.selectLocation(saida.id);
    expect(state.currentLocation.name, 'Saida');
    expect(state.lotsFor(1).map((l) => l.name), contains('Main parking lot'));
    state.logOut();
  });

  test('visits and notifications are what the server returned', () async {
    final state = newState(FakeServer());
    await state.logIn('john.doe@gmail.com', 'admin');
    expect(state.userVisits.single.plateNumber, 'B 123456');
    expect(state.openVisit, same(state.userVisits.single));
    expect(state.openVisit!.entryGate, 'Gate 1 · Entry');
    expect(state.unreadCount, 1);
    await state.markAllRead();
    expect(state.unreadCount, 0);
    state.logOut();
  });

  test('changing entity and editing a vehicle go through the API', () async {
    final server = FakeServer();
    final state = newState(server);
    await state.logIn('john.doe@gmail.com', 'admin');
    expect(state.primaryVehicle!.status, VehicleStatus.approved);
    await state.changeEntity(2);
    expect(server.calls, contains('PATCH /me/entity'));
    expect(state.primaryVehicle!.status, VehicleStatus.pending);
    await state.removeVehicle(state.primaryVehicle!);
    expect(server.calls, contains('DELETE /vehicles/7'));
    state.logOut();
  });
}
