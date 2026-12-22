// Domain models for the driver app.
//
// Each class is one row of a table in the database, as the back end returns it
// (see docs/API.md):
//
//   entities ──< locations ──< parking_lots
//      │
//   users ──< vehicles ──< visits >── parking_lots
//      └──< notifications
//
// A driver belongs to one entity (e.g. LIU). Inside the app they choose which
// location of that entity they are parking at (Beirut today, Tripoli tomorrow).

enum EntityType { university, mall, hospital, residential, company }

extension EntityTypeLabel on EntityType {
  String get label => switch (this) {
        EntityType.university => 'University',
        EntityType.mall => 'Mall',
        EntityType.hospital => 'Hospital',
        EntityType.residential => 'Residential',
        EntityType.company => 'Company',
      };
}

DateTime _date(dynamic value) => DateTime.parse(value as String).toLocal();

class ParkingEntity {
  const ParkingEntity({
    required this.id,
    required this.name,
    required this.shortName,
    required this.type,
  });

  factory ParkingEntity.fromJson(Map<String, dynamic> j) {
    final name = j['name'] as String;
    // "Lebanese International University" -> "LIU"; short names stay as they are.
    final words = name.split(RegExp(r'\s+')).where((w) => w.isNotEmpty).toList();
    final shortName =
        words.length >= 3 ? words.map((w) => w[0].toUpperCase()).join() : name;
    return ParkingEntity(
      id: j['id'] as int,
      name: name,
      shortName: shortName,
      type: EntityType.values.firstWhere((t) => t.name == j['type'],
          orElse: () => EntityType.company),
    );
  }

  final int id;
  final String name;
  final String shortName;
  final EntityType type;
}

class SiteLocation {
  const SiteLocation({
    required this.id,
    required this.entityId,
    required this.name,
    required this.officePhone,
    required this.officeEmail,
  });

  factory SiteLocation.fromJson(Map<String, dynamic> j) => SiteLocation(
        id: j['id'] as int,
        entityId: j['entityId'] as int,
        name: j['name'] as String,
        officePhone: (j['officePhone'] ?? '') as String,
        officeEmail: (j['officeEmail'] ?? '') as String,
      );

  final int id;
  final int entityId;
  final String name;
  final String officePhone;
  final String officeEmail;
}

class ParkingLot {
  const ParkingLot({
    required this.id,
    required this.locationId,
    required this.name,
    required this.description,
    required this.totalSlots,
    required this.occupiedSlots,
  });

  factory ParkingLot.fromJson(Map<String, dynamic> j) => ParkingLot(
        id: j['id'] as int,
        locationId: j['locationId'] as int,
        name: j['name'] as String,
        description: (j['description'] ?? '') as String,
        totalSlots: j['totalSlots'] as int,
        occupiedSlots: j['occupiedSlots'] as int,
      );

  final int id;
  final int locationId;
  final String name;
  final String description;
  final int totalSlots;
  final int occupiedSlots;

  int get freeSlots => totalSlots - occupiedSlots;

  /// Amber when 25% or less of the lot is free (storyboard 06, control 2).
  bool get nearlyFull => freeSlots <= (totalSlots * 0.25).floor();
}

class User {
  User({
    required this.id,
    required this.fullName,
    required this.email,
    required this.phone,
    required this.entityId,
    this.notifyGate = true,
  });

  /// The server never sends the password, only the profile.
  factory User.fromJson(Map<String, dynamic> j) => User(
        id: j['id'] as int,
        fullName: j['fullName'] as String,
        email: j['email'] as String,
        phone: (j['phone'] ?? '') as String,
        entityId: j['entityId'] as int,
        notifyGate: (j['notifyGate'] ?? true) as bool,
      );

  final int id;
  String fullName;
  String email;
  String phone;
  int entityId;
  bool notifyGate;

  String get firstName => fullName.trim().split(RegExp(r'\s+')).first;

  String get initials {
    final parts = fullName.trim().split(RegExp(r'\s+'));
    if (parts.length == 1) return parts.first.substring(0, 1).toUpperCase();
    return (parts.first[0] + parts.last[0]).toUpperCase();
  }
}

enum VehicleStatus { pending, approved, rejected, blocked }

extension VehicleStatusLabel on VehicleStatus {
  String get label => switch (this) {
        VehicleStatus.pending => 'Pending',
        VehicleStatus.approved => 'Approved',
        VehicleStatus.rejected => 'Rejected',
        VehicleStatus.blocked => 'Blocked',
      };
}

class Vehicle {
  Vehicle({
    required this.id,
    required this.userId,
    required this.plateNumber,
    required this.makeModel,
    required this.color,
    this.status = VehicleStatus.pending,
    this.rejectionReason,
    DateTime? createdAt,
  }) : createdAt = createdAt ?? DateTime.now();

  factory Vehicle.fromJson(Map<String, dynamic> j) => Vehicle(
        id: j['id'] as int,
        userId: j['userId'] as int,
        plateNumber: j['plateNumber'] as String,
        makeModel: (j['makeModel'] ?? '') as String,
        color: (j['color'] ?? '') as String,
        status: VehicleStatus.values.firstWhere((s) => s.name == j['status'],
            orElse: () => VehicleStatus.pending),
        rejectionReason: j['rejectionReason'] as String?,
        createdAt: _date(j['createdAt']),
      );

  final int id;
  final int userId;
  final String plateNumber;
  final String makeModel;
  final String color;
  final VehicleStatus status;
  final String? rejectionReason;
  final DateTime createdAt;

  String get description =>
      [makeModel, color].where((s) => s.trim().isNotEmpty).join(' · ');
}

class Visit {
  const Visit({
    required this.id,
    required this.plateNumber,
    required this.lotId,
    required this.locationId,
    required this.entryTime,
    this.exitTime,
    this.entryGate,
    this.exitGate,
    this.confidence,
  });

  factory Visit.fromJson(Map<String, dynamic> j) => Visit(
        id: j['id'] as int,
        plateNumber: j['plateNumber'] as String,
        lotId: j['lotId'] as int,
        locationId: j['locationId'] as int,
        entryTime: _date(j['enteredAt']),
        exitTime: j['exitedAt'] == null ? null : _date(j['exitedAt']),
        entryGate: j['entryGate'] as String?,
        exitGate: j['exitGate'] as String?,
        confidence: (j['confidence'] as num?)?.round(),
      );

  final int id;
  final String plateNumber;
  final int lotId;
  final int locationId;
  final DateTime entryTime;
  final DateTime? exitTime;
  final String? entryGate;
  final String? exitGate;

  /// Plate-read confidence (%) reported by the recognition service.
  final int? confidence;

  bool get isOpen => exitTime == null;
  Duration get duration => (exitTime ?? DateTime.now()).difference(entryTime);
}

enum NotificationKind { gateEntry, gateExit, approval, rejection, spaces }

class AppNotification {
  AppNotification({
    required this.id,
    required this.kind,
    required this.title,
    required this.body,
    required this.time,
    this.read = false,
  });

  factory AppNotification.fromJson(Map<String, dynamic> j) => AppNotification(
        id: j['id'] as int,
        kind: switch (j['type']) {
          'entry' => NotificationKind.gateEntry,
          'exit' => NotificationKind.gateExit,
          'approved' => NotificationKind.approval,
          'rejected' => NotificationKind.rejection,
          _ => NotificationKind.spaces,
        },
        title: j['title'] as String,
        body: j['body'] as String,
        time: _date(j['createdAt']),
        read: j['isRead'] as bool,
      );

  final int id;
  final NotificationKind kind;
  final String title;
  final String body;
  final DateTime time;
  bool read;
}
