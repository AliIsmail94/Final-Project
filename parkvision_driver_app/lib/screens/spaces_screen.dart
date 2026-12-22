import 'dart:async';

import 'package:flutter/material.dart';

import '../models/models.dart';
import '../state/app_state.dart';
import '../theme/app_theme.dart';
import '../widgets/common.dart';
import '../widgets/location_selector.dart';

/// 06 Free spaces: the parking lots of the location the driver picked.
///
/// While this tab is open the numbers are re-fetched every 10 seconds. A dot
/// next to the title turns amber while fetching and green once updated.
/// The 06a offline state comes back with the server (a failed fetch will show
/// it with a "Try again" button).
class SpacesScreen extends StatefulWidget {
  const SpacesScreen({super.key, required this.active});

  /// True while the Spaces tab is on screen; polling only runs then.
  final bool active;

  @override
  State<SpacesScreen> createState() => _SpacesScreenState();
}

class _SpacesScreenState extends State<SpacesScreen> {
  static const _interval = Duration(seconds: 10);

  /// Keeps the amber dot visible long enough to notice. A real request takes
  /// a moment anyway; the dummy list returns instantly.
  static const _minFetchTime = Duration(milliseconds: 800);

  Timer? _timer;
  List<ParkingLot>? _lots;
  int? _lotsLocationId;
  bool _fetching = false;
  DateTime? _updatedAt;

  @override
  void initState() {
    super.initState();
    if (widget.active) _start();
  }

  @override
  void didUpdateWidget(SpacesScreen old) {
    super.didUpdateWidget(old);
    if (widget.active && !old.active) _start();
    if (!widget.active && old.active) _stop();
  }

  @override
  void dispose() {
    _stop();
    super.dispose();
  }

  void _start() {
    _timer?.cancel();
    _timer = Timer.periodic(_interval, (_) => _fetch());
    _fetch();
  }

  void _stop() {
    _timer?.cancel();
    _timer = null;
  }

  Future<void> _fetch() async {
    if (_fetching) return;
    final state = AppScope.read(context);
    if (!state.canSeeSpaces) return;
    final locationId = state.currentLocation.id;
    setState(() => _fetching = true);
    final results = await Future.wait<Object?>([
      state.fetchLots(locationId),
      Future<void>.delayed(_minFetchTime),
    ]);
    if (!mounted) return;
    setState(() {
      _lots = results.first as List<ParkingLot>;
      _lotsLocationId = locationId;
      _fetching = false;
      _updatedAt = DateTime.now();
    });
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final location = state.currentLocation;

    if (!state.canSeeSpaces) return _locked(state);

    // Location just changed: show its lots right away and fetch fresh numbers.
    if (_lotsLocationId != location.id) {
      _lots = state.lotsFor(location.id);
      _lotsLocationId = location.id;
      if (widget.active) WidgetsBinding.instance.addPostFrameCallback((_) => _fetch());
    }
    final lots = _lots!;
    final total = lots.fold(0, (sum, l) => sum + l.totalSlots);
    final free = lots.fold(0, (sum, l) => sum + l.freeSlots);

    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
      children: [
        const LocationSelector(),
        const SizedBox(height: 12),
        if (lots.isEmpty)
          const Card(
            child: EmptyState(
              icon: Icons.local_parking,
              title: 'No parking lots yet',
              message: 'This location has no parking lots registered in ParkVision.',
            ),
          )
        else ...[
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text('${location.name} · all lots', style: AppText.small),
                      ),
                      _RefreshDot(fetching: _fetching, updatedAt: _updatedAt),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.baseline,
                    textBaseline: TextBaseline.alphabetic,
                    children: [
                      Text('$free',
                          style: const TextStyle(
                              fontFamily: AppText.displayFamily,
                              fontSize: 40,
                              fontWeight: FontWeight.w700)),
                      const SizedBox(width: 8),
                      Text('of $total spaces free', style: AppText.bodyMuted),
                    ],
                  ),
                  const SizedBox(height: 10),
                  CapacityBar(free: free, total: total, height: 10),
                ],
              ),
            ),
          ),
          const SizedBox(height: 18),
          SectionLabel('Parking lots at ${location.name}'),
          for (final lot in lots) ...[
            _LotCard(lot: lot),
            const SizedBox(height: 10),
          ],
        ],
      ],
    );
  }
}

/// Shown instead of the lots while the driver has no approved plate.
Widget _locked(AppState state) {
  final status = state.primaryVehicle?.status;
  final (IconData icon, MessageTone tone, String title, String message) = switch (status) {
    VehicleStatus.pending => (
        Icons.schedule,
        MessageTone.warning,
        'Waiting for approval',
        'Free spaces will show here once the admin approves your plate.',
      ),
    VehicleStatus.rejected => (
        Icons.block,
        MessageTone.error,
        'Plate rejected',
        'Free spaces are only shown to approved drivers. Fix your plate details '
            'from Home and resubmit.',
      ),
    VehicleStatus.blocked => (
        Icons.block,
        MessageTone.error,
        'Access blocked',
        'Free spaces are only shown to approved drivers. Contact the parking office.',
      ),
    _ => (
        Icons.directions_car_outlined,
        MessageTone.info,
        'No approved plate',
        'Register your plate from Home. Free spaces show here once it is approved.',
      ),
  };
  return ListView(
    padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
    children: [
      const LocationSelector(),
      const SizedBox(height: 12),
      Card(child: EmptyState(icon: icon, tone: tone, title: title, message: message)),
    ],
  );
}

class _LotCard extends StatelessWidget {
  const _LotCard({required this.lot});
  final ParkingLot lot;

  @override
  Widget build(BuildContext context) {
    final full = lot.freeSlots == 0;
    final (color, bg) = full
        ? (AppColors.error, AppColors.errorSoft)
        : lot.nearlyFull
            ? (AppColors.warningText, AppColors.warningSoft)
            : (AppColors.success, AppColors.successSoft);
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(lot.name,
                      style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 2),
                  Text(lot.description, style: AppText.small),
                  const SizedBox(height: 8),
                  CapacityBar(free: lot.freeSlots, total: lot.totalSlots, height: 6),
                  const SizedBox(height: 6),
                  Text('${lot.occupiedSlots} / ${lot.totalSlots} occupied',
                      style: AppText.small),
                ],
              ),
            ),
            const SizedBox(width: 16),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(10)),
              child: Text(full ? 'Full' : '${lot.freeSlots} free',
                  style: TextStyle(color: color, fontWeight: FontWeight.w700, fontSize: 14)),
            ),
          ],
        ),
      ),
    );
  }
}

/// Amber while fetching, green once the numbers are up to date.
class _RefreshDot extends StatelessWidget {
  const _RefreshDot({required this.fetching, required this.updatedAt});
  final bool fetching;
  final DateTime? updatedAt;

  @override
  Widget build(BuildContext context) {
    final color = fetching || updatedAt == null ? AppColors.warning : AppColors.success;
    final t = updatedAt;
    final label = fetching
        ? 'Updating…'
        : t == null
            ? 'Not updated yet'
            : 'Updated ${formatTime(t)}:${t.second.toString().padLeft(2, '0')}';
    return Semantics(
      label: label,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          AnimatedContainer(
            duration: const Duration(milliseconds: 300),
            width: 10,
            height: 10,
            decoration: BoxDecoration(
              color: color,
              shape: BoxShape.circle,
              boxShadow: [BoxShadow(color: color.withValues(alpha: 0.35), blurRadius: 6)],
            ),
          ),
          const SizedBox(width: 6),
          Text(label, style: AppText.small),
        ],
      ),
    );
  }
}
