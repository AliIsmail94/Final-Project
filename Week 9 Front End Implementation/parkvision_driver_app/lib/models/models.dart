// Domain models for the driver app.
//
// Each class is one row of a future MySQL table, linked by ids:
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

class ParkingEntity {
  const ParkingEntity({
    required this.id,
    required this.name,
    required this.shortName,
    required this.type,
  });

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

enum UserRole { driver, admin }

class User {
  User({
    required this.id,
    required this.fullName,
    required this.email,
    required this.phone,
    required this.password,
    required this.entityId,
    this.role = UserRole.driver,
    this.notifyGate = true,
    DateTime? createdAt,
  }) : createdAt = createdAt ?? DateTime.now();

  final int id;
  String fullName;
  String email;

  String phone;

  // Plain text only in the dummy data. The server will store a bcrypt hash.
  String password;
  int entityId;
  final UserRole role;
  bool notifyGate;
  final DateTime createdAt;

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

  final int id;
  final int userId;
  String plateNumber;
  String makeModel;
  String color;
  VehicleStatus status;
  String? rejectionReason;
  DateTime createdAt;

  String get description =>
      [makeModel, color].where((s) => s.trim().isNotEmpty).join(' · ');
}

class Visit {
  const Visit({
    required this.id,
    required this.vehicleId,
    required this.lotId,
    required this.entryTime,
    this.exitTime,
    this.entryGate = 'Gate 1 · Entry',
    this.exitGate,
    this.confidence = 96,
  });

  final int id;
  final int vehicleId;
  final int lotId;
  final DateTime entryTime;
  final DateTime? exitTime;
  final String entryGate;
  final String? exitGate;

  /// Plate-read confidence (%) reported by the recognition service.
  final int confidence;

  bool get isOpen => exitTime == null;
  Duration get duration => (exitTime ?? DateTime.now()).difference(entryTime);
}

enum NotificationKind { gateEntry, gateExit, approval, rejection }

class AppNotification {
  AppNotification({
    required this.id,
    required this.userId,
    required this.kind,
    required this.title,
    required this.body,
    required this.time,
    this.read = false,
  });

  final int id;
  final int userId;
  final NotificationKind kind;
  final String title;
  final String body;
  final DateTime time;
  bool read;
}
