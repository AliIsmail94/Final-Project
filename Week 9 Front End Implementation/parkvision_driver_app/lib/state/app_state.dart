import 'package:flutter/widgets.dart';

import '../data/dummy_data.dart';
import '../models/models.dart';

/// The app's data access and session.
///
/// Today every method reads or writes the lists in [DummyData]. When the
/// Node.js API is ready, each method becomes an HTTP call to the server (which
/// reads MySQL) and the screens stay the same.
class AppState extends ChangeNotifier {
  // ------------------------------------------------------------------ lookups

  List<ParkingEntity> get entities => DummyData.entities;

  ParkingEntity entityById(int id) => DummyData.entities.firstWhere((e) => e.id == id);

  List<SiteLocation> locationsFor(int entityId) =>
      DummyData.locations.where((l) => l.entityId == entityId).toList();

  SiteLocation locationById(int id) => DummyData.locations.firstWhere((l) => l.id == id);

  List<ParkingLot> lotsFor(int locationId) =>
      DummyData.parkingLots.where((l) => l.locationId == locationId).toList();

  ParkingLot lotById(int id) => DummyData.parkingLots.firstWhere((l) => l.id == id);

  /// Latest occupancy of a location's lots. The Spaces screen calls this every
  /// 10 seconds. Today it returns the dummy list (so the numbers stay the same);
  /// later it becomes `GET /locations/:id/lots` on the server.
  Future<List<ParkingLot>> fetchLots(int locationId) async => lotsFor(locationId);

  // ------------------------------------------------------------------ session

  User? _user;
  User? get user => _user;
  bool get isLoggedIn => _user != null;

  /// Accepts the e-mail address or the phone number (any common format).
  bool logIn(String identifier, String password) {
    final id = identifier.trim().toLowerCase();
    final phone = normalizePhone(identifier);
    final match = DummyData.users.where((u) =>
        (u.email.toLowerCase() == id ||
            (phone.isNotEmpty && normalizePhone(u.phone) == phone)) &&
        u.password == password);
    if (match.isEmpty) return false;
    _user = match.first;
    _locationId = null;
    notifyListeners();
    return true;
  }

  void logOut() {
    _user = null;
    _locationId = null;
    notifyListeners();
  }

  bool phoneTaken(String phone) {
    final p = normalizePhone(phone);
    return p.isNotEmpty && DummyData.users.any((u) => normalizePhone(u.phone) == p);
  }

  /// Lebanese numbers typed as "+961 70 123 456", "00961 70123456",
  /// "070 123 456" or "70123456" all become "70123456".
  static String normalizePhone(String raw) {
    var digits = raw.replaceAll(RegExp(r'\D'), '');
    if (digits.startsWith('00961')) digits = digits.substring(5);
    if (digits.startsWith('961')) digits = digits.substring(3);
    if (digits.startsWith('0')) digits = digits.substring(1);
    // Only treat it as a phone number if it is digits-only input.
    return RegExp(r'^[\d\s+()-]+$').hasMatch(raw.trim()) ? digits : '';
  }

  bool emailTaken(String email) => DummyData.users
      .any((u) => u.email.toLowerCase() == email.trim().toLowerCase());

  void signUp({
    required String fullName,
    required String email,
    required String phone,
    required String password,
    required int entityId,
    required String plate,
    required String makeModel,
    required String color,
  }) {
    final user = User(
      id: _nextId(DummyData.users.map((u) => u.id)),
      fullName: fullName.trim(),
      email: email.trim(),
      phone: phone.trim(),
      password: password,
      entityId: entityId,
    );
    DummyData.users.add(user);
    _user = user;
    _locationId = null;
    addVehicle(plate, makeModel, color); // also notifies listeners
  }

  // --------------------------------------------------- current user's entity

  ParkingEntity get userEntity => entityById(_user!.entityId);

  List<SiteLocation> get userLocations => locationsFor(_user!.entityId);

  /// Moving to another entity needs approval again: the plates go back to
  /// Pending until the admin (one admin for all entities) approves them.
  void changeEntity(int entityId) {
    final u = _user;
    if (u == null || u.entityId == entityId) return;
    u.entityId = entityId;
    _locationId = null;
    for (final v in userVehicles) {
      if (v.status != VehicleStatus.blocked) {
        v
          ..status = VehicleStatus.pending
          ..rejectionReason = null;
      }
    }
    notifyListeners();
  }

  // ---------------------------------------- location the driver parks at today

  int? _locationId;

  /// Chosen inside the app and changeable any time. Defaults to the entity's
  /// first location until the driver picks one.
  SiteLocation get currentLocation {
    final locations = userLocations;
    return locations.firstWhere((l) => l.id == _locationId,
        orElse: () => locations.first);
  }

  void selectLocation(int locationId) {
    _locationId = locationId;
    notifyListeners();
  }

  // ----------------------------------------------------------------- vehicles

  List<Vehicle> get userVehicles =>
      DummyData.vehicles.where((v) => v.userId == _user?.id).toList();

  /// Free spaces are only shown to drivers with an approved plate. Pending,
  /// rejected or blocked drivers (or no plate yet) see the Spaces tab locked.
  bool get canSeeSpaces =>
      userVehicles.any((v) => v.status == VehicleStatus.approved);

  Vehicle? get primaryVehicle {
    final list = userVehicles;
    return list.isEmpty ? null : list.first;
  }

  bool plateTaken(String plate, {int? exceptVehicleId}) =>
      DummyData.vehicles.any((v) => v.plateNumber == plate && v.id != exceptVehicleId);

  void addVehicle(String plate, String makeModel, String color) {
    final u = _user;
    if (u == null) return;
    DummyData.vehicles.add(Vehicle(
      id: _nextId(DummyData.vehicles.map((v) => v.id)),
      userId: u.id,
      plateNumber: plate,
      makeModel: makeModel,
      color: color,
    ));
    notifyListeners();
  }

  void resubmitVehicle(Vehicle vehicle, String plate, String makeModel, String color) {
    vehicle
      ..plateNumber = plate
      ..makeModel = makeModel
      ..color = color
      ..status = VehicleStatus.pending
      ..rejectionReason = null
      ..createdAt = DateTime.now();
    notifyListeners();
  }

  void removeVehicle(Vehicle vehicle) {
    DummyData.vehicles.remove(vehicle);
    notifyListeners();
  }

  /// Plates look like "B 123456": one letter, then 3–7 digits.
  static final _plateRegex = RegExp(r'^([A-Z])\s*(\d{3,7})$');

  static String normalizePlate(String raw) =>
      raw.toUpperCase().trim().replaceAll(RegExp(r'\s+'), ' ');

  static bool isValidPlate(String raw) => _plateRegex.hasMatch(normalizePlate(raw));

  static String formatPlate(String raw) {
    final m = _plateRegex.firstMatch(normalizePlate(raw));
    return m == null ? normalizePlate(raw) : '${m.group(1)} ${m.group(2)}';
  }

  // ------------------------------------------------------------------- visits

  /// The user's visits, newest first.
  List<Visit> get userVisits {
    final ids = userVehicles.map((v) => v.id).toSet();
    return DummyData.visits.where((v) => ids.contains(v.vehicleId)).toList()
      ..sort((a, b) => b.entryTime.compareTo(a.entryTime));
  }

  Visit? get lastVisit => userVisits.where((v) => !v.isOpen).firstOrNull;

  Visit? get openVisit => userVisits.where((v) => v.isOpen).firstOrNull;

  String plateForVehicle(int vehicleId) =>
      DummyData.vehicles.firstWhere((v) => v.id == vehicleId).plateNumber;

  /// "LIU Beirut · Main parking lot"
  String describeLot(int lotId) {
    final lot = lotById(lotId);
    final location = locationById(lot.locationId);
    final entity = entityById(location.entityId);
    return '${entity.shortName} ${location.name} · ${lot.name}';
  }

  // ------------------------------------------------------------ notifications

  List<AppNotification> get userNotifications =>
      DummyData.notifications.where((n) => n.userId == _user?.id).toList()
        ..sort((a, b) => b.time.compareTo(a.time));

  int get unreadCount => userNotifications.where((n) => !n.read).length;

  void markAllRead() {
    for (final n in userNotifications) {
      n.read = true;
    }
    notifyListeners();
  }

  // ----------------------------------------------------------------- settings

  bool changePassword(String current, String next) {
    final u = _user;
    if (u == null || u.password != current) return false;
    u.password = next;
    notifyListeners();
    return true;
  }

  void setNotifyGate(bool value) {
    _user?.notifyGate = value;
    notifyListeners();
  }

  // ------------------------------------------------------------------ helpers

  static int _nextId(Iterable<int> ids) =>
      ids.isEmpty ? 1 : ids.reduce((a, b) => a > b ? a : b) + 1;

  static String formatDuration(Duration d) {
    final h = d.inHours;
    final m = d.inMinutes % 60;
    if (h == 0) return '$m min';
    return '$h h $m min';
  }
}

/// Makes [AppState] available to every screen: `AppScope.of(context)`.
class AppScope extends InheritedNotifier<AppState> {
  const AppScope({super.key, required AppState state, required super.child})
      : super(notifier: state);

  static AppState of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<AppScope>()!.notifier!;

  /// Read without rebuilding when the state changes (for callbacks).
  static AppState read(BuildContext context) =>
      context.getInheritedWidgetOfExactType<AppScope>()!.notifier!;
}
