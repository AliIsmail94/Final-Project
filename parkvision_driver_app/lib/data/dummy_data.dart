import '../models/models.dart';

/// Dummy data, one list per future database table.
///
/// The app reads and writes these lists until it is connected to the server.
/// Then this file is deleted and each lookup in `AppState` becomes an API call.
/// Names, plates, phone numbers and e-mail addresses are placeholders.
class DummyData {
  DummyData._();

  // ------------------------------------------------------------------ entities

  static final entities = <ParkingEntity>[
    const ParkingEntity(
        id: 1, name: 'Lebanese International University', shortName: 'LIU',
        type: EntityType.university),
    const ParkingEntity(
        id: 2, name: 'Cedar Grove Mall', shortName: 'Cedar Grove', type: EntityType.mall),
    const ParkingEntity(
        id: 3, name: 'Northgate Medical Center', shortName: 'Northgate MC',
        type: EntityType.hospital),
  ];

  // ----------------------------------------------------------------- locations
  // Same rows as the admin dashboard (frontend/src/data/DummyData.js).

  static final locations = <SiteLocation>[
    const SiteLocation(id: 1, entityId: 1, name: 'Beirut',
        officePhone: '+961 1 000 001', officeEmail: 'parking.beirut@example.com'),
    const SiteLocation(id: 2, entityId: 1, name: 'Saida',
        officePhone: '+961 7 000 002', officeEmail: 'parking.saida@example.com'),
    const SiteLocation(id: 3, entityId: 2, name: 'Dbayeh',
        officePhone: '+961 4 000 003', officeEmail: 'parking.dbayeh@example.com'),
    const SiteLocation(id: 4, entityId: 2, name: 'Jnah',
        officePhone: '+961 1 000 004', officeEmail: 'parking.jnah@example.com'),
    const SiteLocation(id: 5, entityId: 3, name: 'Hamra',
        officePhone: '+961 1 000 005', officeEmail: 'parking.hamra@example.com'),
  ];

  // -------------------------------------------------------------- parking_lots
  //
  // Same 7 lots (500 slots) as the admin dashboard. Lot 1 (LIU Beirut main) is
  // the miniature model's lot. Occupancy matches the dashboard's gate events:
  // Rami Saab is parked in lot 1; every other lot is empty.

  static final parkingLots = <ParkingLot>[
    // LIU Beirut
    const ParkingLot(id: 1, locationId: 1, name: 'Main parking lot',
        description: 'Near the main entrance', totalSlots: 40, occupiedSlots: 1),
    const ParkingLot(id: 2, locationId: 1, name: 'Underground lot',
        description: 'Below the library', totalSlots: 60, occupiedSlots: 0),
    // LIU Saida
    const ParkingLot(id: 3, locationId: 2, name: 'Main parking lot',
        description: 'Near the main entrance', totalSlots: 50, occupiedSlots: 0),
    // Cedar Grove Mall Dbayeh
    const ParkingLot(id: 4, locationId: 3, name: 'Visitors and guests',
        description: 'Ground floor and basement', totalSlots: 150, occupiedSlots: 0),
    const ParkingLot(id: 5, locationId: 3, name: 'Staff parking',
        description: 'Behind the loading bay', totalSlots: 50, occupiedSlots: 0),
    // Cedar Grove Mall Jnah
    const ParkingLot(id: 6, locationId: 4, name: 'Main parking lot',
        description: 'Ground floor', totalSlots: 80, occupiedSlots: 0),
    // Northgate Medical Center Hamra
    const ParkingLot(id: 7, locationId: 5, name: 'Main parking lot',
        description: 'Emergency entrance side', totalSlots: 70, occupiedSlots: 0),
  ];

  // --------------------------------------------------------------------- users
  //
  // Same drivers as the admin dashboard. Log in with the e-mail or the phone
  // number, and the password:
  //   john.doe@gmail.com / admin     → plate approved, parked in LIU Beirut now
  //   rami.s@gmail.com   / rami1234  → plate approved, left this morning
  //   sara.h@gmail.com   / sara1234  → plate pending
  //   omar.k@gmail.com   / omar1234  → plate rejected

  static final users = <User>[
    User(id: 1, fullName: 'John Doe', password: 'admin',
        email: 'john.doe@gmail.com', phone: '+961 70 123 456', entityId: 1),
    User(id: 2, fullName: 'Rami Saab', password: 'rami1234',
        email: 'rami.s@gmail.com', phone: '+961 78 111 222', entityId: 1),
    User(id: 3, fullName: 'Sara Haddad', password: 'sara1234',
        email: 'sara.h@gmail.com', phone: '+961 71 222 333', entityId: 1),
    User(id: 4, fullName: 'Omar Khalil', password: 'omar1234',
        email: 'omar.k@gmail.com', phone: '+961 76 444 555', entityId: 1),
  ];

  // ------------------------------------------------------------------ vehicles

  static final vehicles = <Vehicle>[
    Vehicle(id: 1, userId: 1, plateNumber: 'B 123456', makeModel: 'Toyota Corolla',
        color: 'White', status: VehicleStatus.approved, createdAt: _at(11, 30, 7, 0)),
    Vehicle(id: 2, userId: 2, plateNumber: 'G 554321', makeModel: 'Nissan Sunny',
        color: 'Black', status: VehicleStatus.approved, createdAt: _at(11, 30, 7, 5)),
    Vehicle(id: 3, userId: 3, plateNumber: 'G 554210', makeModel: 'Kia Picanto',
        color: 'Red', status: VehicleStatus.pending, createdAt: _at(11, 30, 7, 52)),
    Vehicle(id: 4, userId: 4, plateNumber: 'M 330987', makeModel: 'Honda Civic',
        color: 'Grey', status: VehicleStatus.rejected,
        rejectionReason: 'the registration details could not be verified.',
        createdAt: _at(11, 29, 18, 31)),
  ];

  // -------------------------------------------------------------------- visits
  //
  // Built from the admin dashboard's gate events in lot 1 (LIU Beirut, main lot):
  //   30 Nov  08:20 B 123456 in (96%) · 08:40 G 554321 in (91%) · 08:55 B 123456 out
  //    1 Dec  08:05 G 554321 out · 09:00 B 123456 in (95%), still parked

  static final visits = <Visit>[
    Visit(id: 1, vehicleId: 1, lotId: 1, entryTime: _at(11, 30, 8, 20),
        exitTime: _at(11, 30, 8, 55), exitGate: 'Gate 2 · Exit', confidence: 96),
    Visit(id: 2, vehicleId: 2, lotId: 1, entryTime: _at(11, 30, 8, 40),
        exitTime: _at(12, 1, 8, 5), exitGate: 'Gate 2 · Exit', confidence: 91),
    Visit(id: 3, vehicleId: 1, lotId: 1, entryTime: _at(12, 1, 9, 0), confidence: 95),
  ];

  // ------------------------------------------------------------- notifications

  static final notifications = <AppNotification>[
    // John Doe
    AppNotification(id: 1, userId: 1, kind: NotificationKind.gateEntry,
        title: 'Welcome! Gate opened',
        body: 'Plate B 123456 recognised (95%). Your visit started at 09:00.',
        time: _at(12, 1, 9, 0)),
    AppNotification(id: 2, userId: 1, kind: NotificationKind.gateExit,
        title: 'Visit ended', body: 'Goodbye! You left LIU Beirut at 08:55 after 35 min.',
        time: _at(11, 30, 8, 55), read: true),
    AppNotification(id: 3, userId: 1, kind: NotificationKind.gateEntry,
        title: 'Welcome! Gate opened',
        body: 'Plate B 123456 recognised (96%). Your visit started at 08:20.',
        time: _at(11, 30, 8, 20), read: true),
    AppNotification(id: 4, userId: 1, kind: NotificationKind.approval,
        title: 'Plate approved',
        body: 'B 123456 is approved. The gate opens automatically at every LIU location.',
        time: _at(11, 30, 7, 30), read: true),
    // Rami Saab
    AppNotification(id: 5, userId: 2, kind: NotificationKind.gateExit,
        title: 'Visit ended',
        body: 'Goodbye! You left LIU Beirut at 08:05 after 23 h 25 min.',
        time: _at(12, 1, 8, 5)),
    AppNotification(id: 6, userId: 2, kind: NotificationKind.gateEntry,
        title: 'Welcome! Gate opened',
        body: 'Plate G 554321 recognised (91%). Your visit started at 08:40.',
        time: _at(11, 30, 8, 40), read: true),
    AppNotification(id: 7, userId: 2, kind: NotificationKind.approval,
        title: 'Plate approved',
        body: 'G 554321 is approved. The gate opens automatically at every LIU location.',
        time: _at(11, 30, 7, 35), read: true),
    // Omar Khalil
    AppNotification(id: 8, userId: 4, kind: NotificationKind.rejection,
        title: 'Plate rejected',
        body: 'M 330987 was rejected. Check the details and resubmit.',
        time: _at(11, 29, 19, 2)),
  ];

  /// Fixed timestamps, like real database rows: a row keeps its date, so
  /// 30 Nov stays 30 Nov. They are the same ones the admin dashboard uses.
  static DateTime _at(int month, int day, int hour, int minute) =>
      DateTime(2026, month, day, hour, minute);
}
