import 'package:flutter/material.dart';

import '../models/models.dart';
import '../state/app_state.dart';
import '../theme/app_theme.dart';
import '../widgets/common.dart';

enum _Period { week, month, all }

/// 07 Visit history · 07a Empty.
class HistoryScreen extends StatefulWidget {
  const HistoryScreen({super.key});

  @override
  State<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends State<HistoryScreen> {
  _Period _period = _Period.week;

  List<Visit> _filter(List<Visit> visits) {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final from = switch (_period) {
      _Period.week => today.subtract(Duration(days: today.weekday - 1)),
      _Period.month => DateTime(now.year, now.month),
      _Period.all => DateTime(2000),
    };
    final list = visits.where((v) => !v.entryTime.isBefore(from)).toList()
      ..sort((a, b) => b.entryTime.compareTo(a.entryTime));
    return list;
  }

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final all = state.userVisits;
    final visits = _filter(all);
    final total = visits.fold(Duration.zero, (sum, v) => sum + v.duration);

    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
      children: [
        SizedBox(
          width: double.infinity,
          child: SegmentedButton<_Period>(
            showSelectedIcon: false,
            segments: const [
              ButtonSegment(value: _Period.week, label: Text('This week')),
              ButtonSegment(value: _Period.month, label: Text('This month')),
              ButtonSegment(value: _Period.all, label: Text('All')),
            ],
            selected: {_period},
            onSelectionChanged: (s) => setState(() => _period = s.first),
          ),
        ),
        const SizedBox(height: 16),
        if (visits.isEmpty)
          Card(
            child: EmptyState(
              icon: Icons.history,
              title: all.isEmpty ? 'No visits yet' : 'No visits in this period',
              message: all.isEmpty
                  ? 'Your entries and exits will appear here after your first visit '
                      'through the gate.'
                  : 'Try a longer period to see older visits.',
            ),
          )
        else ...[
          SectionLabel(
            '${visits.length} ${visits.length == 1 ? 'visit' : 'visits'}',
            trailing: Text('${AppState.formatDuration(total)} parked', style: AppText.small),
          ),
          for (final v in visits) ...[
            _VisitCard(visit: v),
            const SizedBox(height: 10),
          ],
        ],
      ],
    );
  }
}

class _VisitCard extends StatelessWidget {
  const _VisitCard({required this.visit});
  final Visit visit;

  @override
  Widget build(BuildContext context) {
    final exit = visit.exitTime;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => _showDetails(context),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          child: Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: visit.isOpen ? AppColors.successSoft : AppColors.background,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(visit.isOpen ? Icons.local_parking : Icons.check,
                    color: visit.isOpen ? AppColors.success : AppColors.textMuted),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(formatShortDate(visit.entryTime),
                        style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
                    const SizedBox(height: 2),
                    Text(
                      exit == null
                          ? '${formatTime(visit.entryTime)} → now · in progress'
                          : '${formatTime(visit.entryTime)} → ${formatTime(exit)} · '
                              '${AppState.formatDuration(visit.duration)}',
                      style: AppText.small,
                    ),
                    Text(AppScope.read(context).describeLot(visit.lotId),
                        style: AppText.small, overflow: TextOverflow.ellipsis),
                  ],
                ),
              ),
              const Icon(Icons.chevron_right, color: AppColors.textMuted),
            ],
          ),
        ),
      ),
    );
  }

  void _showDetails(BuildContext context) {
    final exit = visit.exitTime;
    final state = AppScope.read(context);
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      backgroundColor: AppColors.surface,
      builder: (context) {
        Widget row(String label, String value) => Padding(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: Row(
                children: [
                  Text(label, style: AppText.bodyMuted),
                  const SizedBox(width: 16),
                  Expanded(
                    child: Text(value,
                        textAlign: TextAlign.end,
                        style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
                  ),
                ],
              ),
            );
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(24, 0, 24, 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                        child: Text(formatLongDate(visit.entryTime), style: AppText.heading)),
                    PlateView(visit.plateNumber),
                  ],
                ),
                const SizedBox(height: 12),
                const Divider(),
                row('Parking lot', state.describeLot(visit.lotId)),
                row('Entry', '${formatTime(visit.entryTime)}${visit.entryGate == null ? '' : ' · ${visit.entryGate}'}'),
                row('Exit', exit == null ? 'Still inside' : '${formatTime(exit)}${visit.exitGate == null ? '' : ' · ${visit.exitGate}'}'),
                row('Duration', AppState.formatDuration(visit.duration)),
                if (visit.confidence != null)
                  row('Plate read confidence', '${visit.confidence}%'),
              ],
            ),
          ),
        );
      },
    );
  }
}
