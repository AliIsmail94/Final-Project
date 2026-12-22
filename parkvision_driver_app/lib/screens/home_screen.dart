import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../models/models.dart';
import '../state/app_state.dart';
import '../theme/app_theme.dart';
import '../widgets/common.dart';
import '../widgets/location_selector.dart';
import 'register_plate_screen.dart';

/// 04 Home · pending, 04a approved, 04b rejected.
class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key, required this.onOpenTab});
  final ValueChanged<int> onOpenTab;

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final user = state.user!;
    final vehicle = state.primaryVehicle;

    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
      children: [
        Text('${greeting()}, ${user.firstName}', style: AppText.title),
        const SizedBox(height: 12),
        const LocationSelector(),
        const SizedBox(height: 12),
        if (vehicle == null)
          Card(
            child: EmptyState(
              icon: Icons.directions_car_outlined,
              title: 'No vehicle yet',
              message: 'Register your plate so the gate can recognise your car.',
              action: FilledButton(
                onPressed: () => Navigator.of(context).push(
                    MaterialPageRoute(builder: (_) => const RegisterPlateScreen())),
                child: const Text('Register a plate'),
              ),
            ),
          )
        else ...[
          _VehicleCard(
            vehicle: vehicle,
            otherCount: state.userVehicles.length - 1,
            onOpenTab: onOpenTab,
          ),
          const SizedBox(height: 12),
          ..._statusSection(context, state, vehicle),
        ],
      ],
    );
  }

  List<Widget> _statusSection(BuildContext context, AppState state, Vehicle vehicle) {
    switch (vehicle.status) {
      case VehicleStatus.pending:
        return [
          const MessageBanner(
            tone: MessageTone.warning,
            text: 'Waiting for admin approval. You will be notified as soon as your '
                'plate is approved.',
          ),
          const SizedBox(height: 12),
          const Card(
            child: EmptyState(
              icon: Icons.schedule,
              tone: MessageTone.warning,
              title: 'No gate access yet',
              message: 'Until approval, the gate will not open automatically for this plate.',
            ),
          ),
          const SizedBox(height: 16),
          OutlinedButton(
            onPressed: () => showContactOffice(context),
            child: const Text('Contact parking office'),
          ),
        ];
      case VehicleStatus.approved:
        final last = state.lastVisit;
        return [
          const MessageBanner(
            tone: MessageTone.success,
            text: 'Plate approved. The gate opens automatically when you arrive.',
          ),
          const SizedBox(height: 12),
          _TapCard(
            onTap: () => onOpenTab(2),
            child: Row(
              children: [
                const Icon(Icons.schedule, color: AppColors.textMuted),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Last visit', style: AppText.small),
                      const SizedBox(height: 2),
                      Text(
                        last == null
                            ? 'No visits yet'
                            : '${formatRelativeDay(last.entryTime)} · '
                                '${formatTime(last.entryTime)} → ${formatTime(last.exitTime!)}',
                        style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600),
                      ),
                      if (last != null)
                        Text(state.describeLot(last.lotId), style: AppText.small),
                    ],
                  ),
                ),
                const Icon(Icons.chevron_right, color: AppColors.textMuted),
              ],
            ),
          ),
          const SizedBox(height: 16),
          OutlinedButton(
            onPressed: () => showContactOffice(context),
            child: const Text('Contact parking office'),
          ),
        ];
      case VehicleStatus.rejected:
        return [
          MessageBanner(
            tone: MessageTone.error,
            text: 'Plate rejected: '
                '${vehicle.rejectionReason ?? 'the details could not be verified.'}',
          ),
          const SizedBox(height: 12),
          const Card(
            child: EmptyState(
              icon: Icons.block,
              tone: MessageTone.error,
              title: 'Gate access denied',
              message: 'Check your plate number and resubmit, or contact the parking office.',
            ),
          ),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: () => Navigator.of(context).push(MaterialPageRoute(
                builder: (_) => RegisterPlateScreen(vehicle: vehicle))),
            child: const Text('Edit and resubmit plate'),
          ),
          const SizedBox(height: 10),
          OutlinedButton(
            onPressed: () => showContactOffice(context),
            child: const Text('Contact parking office'),
          ),
        ];
      case VehicleStatus.blocked:
        return [
          const MessageBanner(
            tone: MessageTone.error,
            title: 'Plate blocked',
            text: 'The parking office has blocked this plate. The gate will not open for it.',
          ),
          const SizedBox(height: 16),
          OutlinedButton(
            onPressed: () => showContactOffice(context),
            child: const Text('Contact parking office'),
          ),
        ];
    }
  }
}

class _VehicleCard extends StatelessWidget {
  const _VehicleCard({required this.vehicle, required this.otherCount, required this.onOpenTab});
  final Vehicle vehicle;
  final int otherCount;
  final ValueChanged<int> onOpenTab;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Expanded(child: Text('MY VEHICLE', style: AppText.label)),
                StatusChip(vehicle.status),
              ],
            ),
            const SizedBox(height: 4),
            if (vehicle.description.isNotEmpty)
              Text(vehicle.description, style: AppText.bodyMuted),
            const SizedBox(height: 10),
            PlateView(vehicle.plateNumber),
            if (otherCount > 0) ...[
              const SizedBox(height: 10),
              GestureDetector(
                onTap: () => onOpenTab(3),
                child: Text(
                  '+ $otherCount more ${otherCount == 1 ? 'vehicle' : 'vehicles'} in Profile',
                  style: const TextStyle(
                      color: AppColors.skyText, fontSize: 13.5, fontWeight: FontWeight.w600),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _TapCard extends StatelessWidget {
  const _TapCard({required this.child, this.onTap});
  final Widget child;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
          onTap: onTap, child: Padding(padding: const EdgeInsets.all(16), child: child)),
    );
  }
}

/// 7 Contact parking office: the office of the location chosen right now.
void showContactOffice(BuildContext context) {
  final state = AppScope.read(context);
  final location = state.currentLocation;
  final entity = state.userEntity;
  showModalBottomSheet<void>(
    context: context,
    showDragHandle: true,
    backgroundColor: AppColors.surface,
    builder: (context) {
      Widget row(IconData icon, String label, String value) => ListTile(
            leading: Icon(icon),
            title: Text(label, style: AppText.small),
            subtitle: Text(value,
                style: const TextStyle(
                    fontSize: 15.5, fontWeight: FontWeight.w600, color: AppColors.text)),
            trailing: IconButton(
              tooltip: 'Copy',
              icon: const Icon(Icons.copy, size: 20),
              onPressed: () {
                Clipboard.setData(ClipboardData(text: value));
                Navigator.pop(context);
                ScaffoldMessenger.of(context)
                    .showSnackBar(SnackBar(content: Text('$label copied')));
              },
            ),
          );
      return SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(8, 0, 8, 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16),
                child: Text('Parking office · ${entity.shortName} ${location.name}',
                    style: AppText.heading),
              ),
              const SizedBox(height: 8),
              row(Icons.phone_outlined, 'Phone', location.officePhone),
              row(Icons.mail_outline, 'Email', location.officeEmail),
            ],
          ),
        ),
      );
    },
  );
}
