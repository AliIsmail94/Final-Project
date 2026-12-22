import 'dart:async';

import 'package:flutter/widgets.dart';

import '../data/api_client.dart';
import '../models/models.dart';

/// The app's data and session.
///
/// Every action is a call to the back end (parkvision-api, see docs/API.md).
/// The server owns the data; this class keeps a copy of what the screens show
/// and refreshes it every few seconds while a driver is logged in.
class AppState extends ChangeNotifier {
  AppState({ApiClient? api}) : _api = api ?? ApiClient();

  final ApiClient _api;

  // ----------------------------------------------------------------- catalog

  List<ParkingEntity> _entities = [];
  List<SiteLocation> _locations = [];
  final Map<int, List<ParkingLot>> _lots = {};

  /// False when the last request failed because the server cannot be reached.
  bool _offline = false;
  bool get offline => _offline;

  List<ParkingEntity> get entities => _entities;

  ParkingEntity entityById(int id) =>
      _entities.firstWhere((e) => e.id == id, orElse: () => _unknownEntity(id));

  ParkingEntity _unknownEntity(int id) => ParkingEntity(
      id: id, name: 'Your entity', shortName: 'Entity', type: EntityType.company);

  List<SiteLocation> locationsFor(int entityId) =>
      _locations.where((l) => l.entityId == entityId).toList();

  SiteLocation locationById(int id) => _locations.firstWhere((l) => l.id == id);

  List<ParkingLot> lotsFor(int locationId) => _lots[locationId] ?? const [];

  /// Latest occupancy of a location's lots. The Spaces screen calls this every
  /// 10 seconds: `GET /lots?locationId=`.
  Future<List<ParkingLot>> fetchLots(int locationId) async {
    try {
      final data = await _api.get('/lots?locationId=$locationId') as List;
      _lots[locationId] =
          [for (final l in data) ParkingLot.fromJson(l as Map<String, dynamic>)];
      _offline = false;
    } on NetworkException {
      _offline = true;
    }
    return lotsFor(locationId);
  }

  /// Loads the public lists (sign-up needs the entities before anyone logs in).
  /// Returns false when the server could not be reached.
  Future<bool> loadEntities() async {
    try {
      final data = await _api.get('/entities') as List;
      _entities =
          [for (final e in data) ParkingEntity.fromJson(e as Map<String, dynamic>)];
      _offline = false;
      notifyListeners();
      return true;
    } on NetworkException {
      _offline = true;
      notifyListeners();
      return false;
    }
  }

  /// Locations and lots of the logged in driver's entity (`GET /locations`).
  Future<void> _loadSites() async {
    final locations = await _api.get('/locations') as List;
    _locations =
        [for (final l in locations) SiteLocation.fromJson(l as Map<String, dynamic>)];
    for (final location in _locations) {
      final lots = await _api.get('/lots?locationId=${location.id}') as List;
      _lots[location.id] =
          [for (final l in lots) ParkingLot.fromJson(l as Map<String, dynamic>)];
    }
  }

  // ----------------------------------------------------------------- session

  User? _user;
  User? get user => _user;
  bool get isLoggedIn => _user != null;

  Timer? _poll;

  /// `POST /auth/login`. [identifier] is the e-mail or the phone number in any
  /// common format; the server normalises it. Throws [ApiException] when the
  /// details are wrong and [NetworkException] when the server is unreachable.
  Future<void> logIn(String identifier, String password) async {
    final data = await _api
        .post('/auth/login', {'login': identifier.trim(), 'password': password});
    await _startSession(data as Map<String, dynamic>);
  }

  /// `POST /auth/signup` then `POST /vehicles`: the account and the first plate.
  Future<void> signUp({
    required String fullName,
    required String email,
    required String phone,
    required String password,
    required int entityId,
    required String plate,
    required String makeModel,
    required String color,
  }) async {
    final data = await _api.post('/auth/signup', {
      'fullName': fullName.trim(),
      'email': email.trim(),
      'phone': phone.trim(),
      'password': password,
      'entityId': entityId,
    });
    _api.token = (data as Map<String, dynamic>)['token'] as String;
    try {
      await _api.post('/vehicles',
          {'plateNumber': plate, 'makeModel': makeModel, 'color': color});
    } on ApiException {
      // The account exists now. Keep the driver signed in, they can add the
      // plate again from Profile.
    }
    await _startSession(data);
  }

  Future<void> _startSession(Map<String, dynamic> data) async {
    final profile = data['user'] as Map<String, dynamic>;
    if (profile['role'] != 'driver') {
      throw ApiException(403, 'forbidden',
          'This app is for drivers. Admins use the admin dashboard.');
    }
    _api.token = data['token'] as String;
    _user = User.fromJson(profile);
    _locationId = null;
    _vehicles = [];
    _visits = [];
    _notifications = [];
    await refresh();
    _poll?.cancel();
    _poll = Timer.periodic(const Duration(seconds: 15), (_) => refresh(quiet: true));
    notifyListeners();
  }

  /// Reloads everything the screens show. Called after every change and every
  /// 15 seconds.
  Future<void> refresh({bool quiet = false}) async {
    if (_user == null) return;
    try {
      final me = await _api.get('/auth/me') as Map<String, dynamic>;
      _user = User.fromJson(me);
      await _loadSites();
      final vehicles = await _api.get('/me/vehicles') as List;
      _vehicles =
          [for (final v in vehicles) Vehicle.fromJson(v as Map<String, dynamic>)];
      final visits = await _api.get('/me/visits?limit=200') as List;
      _visits = [for (final v in visits) Visit.fromJson(v as Map<String, dynamic>)];
      final notes = await _api.get('/me/notifications?limit=100') as List;
      _notifications =
          [for (final n in notes) AppNotification.fromJson(n as Map<String, dynamic>)];
      _offline = false;
    } on NetworkException {
      _offline = true;
    } on ApiException catch (e) {
      if (e.status == 401) {
        _endSession(); // the token expired (1 hour): back to the log in screen
        return;
      }
      if (!quiet) rethrow;
    }
    notifyListeners();
  }

  void logOut() {
    _endSession();
  }

  void _endSession() {
    _poll?.cancel();
    _poll = null;
    _api.token = null;
    _user = null;
    _locationId = null;
    _vehicles = [];
    _visits = [];
    _notifications = [];
    _locations = [];
    _lots.clear();
    notifyListeners();
  }

  /// `PATCH /me/password`. Throws [ApiException] (401 when the current password
  /// is wrong).
  Future<void> changePassword(String current, String next) async {
    await _api.patch('/me/password', {'currentPassword': current, 'newPassword': next});
  }

  /// `DELETE /me`. The server refuses while the account still has vehicles.
  Future<void> deleteAccount(String password) async {
    await _api.delete('/me', {'password': password});
    _endSession();
  }

  /// Lebanese numbers typed as "+961 70 123 456", "00961 70123456",
  /// "070 123 456" or "70123456" all become "70123456".
  static String normalizePhone(String raw) {
    var digits = raw.replaceAll(RegExp(r'\D'), '');
    if (digits.startsWith('00961')) digits = digits.substring(5);
    if (digits.startsWith('961')) digits = digits.substring(3);
    if (digits.startsWith('0')) digits = digits.substring(1);
    return RegExp(r'^[\d\s+()-]+$').hasMatch(raw.trim()) ? digits : '';
  }

  // --------------------------------------------------- current user's entity

  ParkingEntity get userEntity => entityById(_user!.entityId);

  List<SiteLocation> get userLocations => locationsFor(_user!.entityId);

  /// `PATCH /me/entity`. Moving to another entity needs approval again: the
  /// server sends the plates back to Pending.
  Future<void> changeEntity(int entityId) async {
    final u = _user;
    if (u == null || u.entityId == entityId) return;
    await _api.patch('/me/entity', {'entityId': entityId});
    _locationId = null;
    await refresh();
  }

  // ---------------------------------------- location the driver parks at today

  int? _locationId;

  /// Chosen inside the app and changeable any time. Defaults to the entity's
  /// first location until the driver picks one.
  SiteLocation get currentLocation {
    final locations = userLocations;
    if (locations.isEmpty) {
      return const SiteLocation(
          id: 0, entityId: 0, name: 'No location yet', officePhone: '', officeEmail: '');
    }
    return locations.firstWhere((l) => l.id == _locationId,
        orElse: () => locations.first);
  }

  void selectLocation(int locationId) {
    _locationId = locationId;
    notifyListeners();
  }

  // ----------------------------------------------------------------- vehicles

  List<Vehicle> _vehicles = [];

  List<Vehicle> get userVehicles => _vehicles;

  /// Free spaces are only shown to drivers with an approved plate. Pending,
  /// rejected or blocked drivers (or no plate yet) see the Spaces tab locked.
  bool get canSeeSpaces =>
      userVehicles.any((v) => v.status == VehicleStatus.approved);

  Vehicle? get primaryVehicle => _vehicles.isEmpty ? null : _vehicles.first;

  /// `POST /vehicles`. The plate starts as Pending until the admin approves it.
  Future<void> addVehicle(String plate, String makeModel, String color) async {
    await _api.post('/vehicles',
        {'plateNumber': plate, 'makeModel': makeModel, 'color': color});
    await refresh();
  }

  /// `PATCH /vehicles/:id`. Changing the plate (or fixing a rejected one) sends
  /// the vehicle back to Pending.
  Future<void> editVehicle(
      Vehicle vehicle, String plate, String makeModel, String color) async {
    await _api.patch('/vehicles/${vehicle.id}',
        {'plateNumber': plate, 'makeModel': makeModel, 'color': color});
    await refresh();
  }

  /// `DELETE /vehicles/:id`. The server keeps vehicles that already have a
  /// parking history (409 in_use).
  Future<void> removeVehicle(Vehicle vehicle) async {
    await _api.delete('/vehicles/${vehicle.id}');
    await refresh();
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

  List<Visit> _visits = [];

  /// The user's visits, newest first.
  List<Visit> get userVisits => List.of(_visits)
    ..sort((a, b) => b.entryTime.compareTo(a.entryTime));

  Visit? get lastVisit => userVisits.where((v) => !v.isOpen).firstOrNull;

  Visit? get openVisit => userVisits.where((v) => v.isOpen).firstOrNull;

  /// "LIU Beirut · Main parking lot"
  String describeLot(int lotId) {
    for (final lots in _lots.values) {
      for (final lot in lots) {
        if (lot.id != lotId) continue;
        final location = locationById(lot.locationId);
        final entity = entityById(location.entityId);
        return '${entity.shortName} ${location.name} · ${lot.name}';
      }
    }
    return 'Parking lot';
  }

  // ------------------------------------------------------------ notifications

  List<AppNotification> _notifications = [];

  List<AppNotification> get userNotifications => List.of(_notifications)
    ..sort((a, b) => b.time.compareTo(a.time));

  int get unreadCount => _notifications.where((n) => !n.read).length;

  /// `PATCH /me/notifications/read`.
  Future<void> markAllRead() async {
    if (unreadCount == 0) return;
    try {
      await _api.patch('/me/notifications/read');
      for (final n in _notifications) {
        n.read = true;
      }
      notifyListeners();
    } on NetworkException {
      _offline = true;
    }
  }

  // ----------------------------------------------------------------- settings

  /// `PATCH /me/settings`.
  Future<void> setNotifyGate(bool value) async {
    await _api.patch('/me/settings', {'notifyGate': value});
    _user?.notifyGate = value;
    notifyListeners();
  }

  // ------------------------------------------------------------------ helpers

  static String formatDuration(Duration d) {
    final h = d.inHours;
    final m = d.inMinutes % 60;
    if (h == 0) return '$m min';
    return '$h h $m min';
  }

  @override
  void dispose() {
    _poll?.cancel();
    super.dispose();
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
