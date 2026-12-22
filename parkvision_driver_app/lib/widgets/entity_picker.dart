import 'package:flutter/material.dart';

import '../models/models.dart';
import '../state/app_state.dart';
import '../theme/app_theme.dart';
import 'common.dart';

/// List of entities (university, mall, hospital, ...) to choose from at sign-up.
class EntityPicker extends StatelessWidget {
  const EntityPicker({
    super.key,
    required this.selectedId,
    required this.onChanged,
    this.showError = false,
  });

  final int? selectedId;
  final ValueChanged<int> onChanged;
  final bool showError;

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (state.entities.isEmpty)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: MessageBanner(
              tone: MessageTone.error,
              text: state.offline
                  ? 'Cannot reach the server. Check your connection, then try again.'
                  : 'Loading the list of entities…',
            ),
          ),
        if (state.entities.isEmpty && state.offline)
          TextButton(onPressed: state.loadEntities, child: const Text('Try again')),
        for (final e in state.entities) ...[
          _EntityTile(
            entity: e,
            selected: e.id == selectedId,
            onTap: () => onChanged(e.id),
          ),
          const SizedBox(height: 10),
        ],
        if (showError && selectedId == null)
          const Padding(
            padding: EdgeInsets.only(left: 12),
            child: Text('Choose the entity you park for',
                style: TextStyle(color: AppColors.error, fontSize: 12.5)),
          ),
      ],
    );
  }
}

class _EntityTile extends StatelessWidget {
  const _EntityTile({
    required this.entity,
    required this.selected,
    required this.onTap,
  });

  final ParkingEntity entity;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: selected ? AppColors.skySoft : AppColors.surface,
      borderRadius: BorderRadius.circular(12),
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
                color: selected ? AppColors.sky : AppColors.border, width: selected ? 1.6 : 1),
          ),
          child: Row(
            children: [
              EntityIcon(type: entity.type),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(entity.name,
                        style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
                    const SizedBox(height: 2),
                    Text(entity.type.label, style: AppText.small),
                  ],
                ),
              ),
              Icon(selected ? Icons.radio_button_checked : Icons.radio_button_off,
                  color: selected ? AppColors.sky : AppColors.textMuted, size: 22),
            ],
          ),
        ),
      ),
    );
  }
}

class EntityIcon extends StatelessWidget {
  const EntityIcon({super.key, required this.type});
  final EntityType type;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 40,
      height: 40,
      decoration: BoxDecoration(
        color: AppColors.skySoft,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Icon(
        switch (type) {
          EntityType.university => Icons.school_outlined,
          EntityType.mall => Icons.storefront_outlined,
          EntityType.hospital => Icons.local_hospital_outlined,
          EntityType.residential => Icons.apartment_outlined,
          EntityType.company => Icons.business_outlined,
        },
        color: AppColors.skyText,
      ),
    );
  }
}
