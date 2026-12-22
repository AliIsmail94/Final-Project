import 'package:flutter/material.dart';

import '../state/app_state.dart';
import '../theme/app_theme.dart';
import 'entity_picker.dart';

/// "LIU · Parking at Beirut ▾": the driver switches location any time.
class LocationSelector extends StatelessWidget {
  const LocationSelector({super.key});

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final entity = state.userEntity;
    final location = state.currentLocation;
    final multiple = state.userLocations.length > 1;

    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: multiple ? () => showLocationSheet(context) : null,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          child: Row(
            children: [
              EntityIcon(type: entity.type),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(entity.name,
                        style: AppText.small, overflow: TextOverflow.ellipsis),
                    const SizedBox(height: 2),
                    Text('Parking at ${location.name}',
                        style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600)),
                  ],
                ),
              ),
              if (multiple) ...[
                const SizedBox(width: 8),
                const Text('Change',
                    style: TextStyle(
                        color: AppColors.skyText, fontWeight: FontWeight.w600, fontSize: 14)),
                const Icon(Icons.expand_more, color: AppColors.skyText),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

Future<void> showLocationSheet(BuildContext context) {
  final state = AppScope.read(context);
  final current = state.currentLocation.id;
  return showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    isScrollControlled: true,
    backgroundColor: AppColors.surface,
    builder: (context) => SafeArea(
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.7),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 0, 24, 4),
              child: Text('Where are you parking?', style: AppText.heading),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 0, 24, 8),
              child: Text('${state.userEntity.name} locations', style: AppText.small),
            ),
            Flexible(
              child: ListView(
                shrinkWrap: true,
                children: [
                  for (final l in state.userLocations)
                    Builder(builder: (context) {
                      final lots = state.lotsFor(l.id);
                      final free = lots.fold(0, (sum, lot) => sum + lot.freeSlots);
                      final selected = l.id == current;
                      return ListTile(
                        contentPadding: const EdgeInsets.symmetric(horizontal: 24),
                        leading: Icon(
                            selected ? Icons.radio_button_checked : Icons.radio_button_off,
                            color: selected ? AppColors.sky : AppColors.textMuted),
                        title: Text(l.name,
                            style: const TextStyle(fontWeight: FontWeight.w600)),
                        subtitle: Text(
                            '${lots.length} ${lots.length == 1 ? 'lot' : 'lots'}'
                            '${state.canSeeSpaces ? ' · $free free' : ''}',
                            style: AppText.small),
                        onTap: () {
                          state.selectLocation(l.id);
                          Navigator.pop(context);
                        },
                      );
                    }),
                ],
              ),
            ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    ),
  );
}
