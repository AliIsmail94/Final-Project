import 'package:flutter/material.dart';

import '../data/api_client.dart';
import '../models/models.dart';
import '../state/app_state.dart';
import '../theme/app_theme.dart';
import '../widgets/common.dart';
import '../widgets/entity_picker.dart';
import 'change_entity_screen.dart';
import 'register_plate_screen.dart';

/// 08 Profile and vehicles.
class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final state = AppScope.of(context);
    final user = state.user!;

    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 4, 20, 32),
      children: [
        // 1 Account details
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 28,
                  backgroundColor: AppColors.graphite,
                  child: Text(user.initials,
                      style: const TextStyle(
                          color: AppColors.onDark, fontSize: 18, fontWeight: FontWeight.w700)),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(user.fullName, style: AppText.heading),
                      const SizedBox(height: 2),
                      Text(user.email, style: AppText.small),
                      Text(user.phone, style: AppText.small),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 20),

        // Entity the driver parks for (locations are picked on Home / Spaces)
        const SectionLabel('Entity'),
        Card(
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: () => Navigator.of(context)
                .push(MaterialPageRoute(builder: (_) => const ChangeEntityScreen())),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              child: Row(
                children: [
                  EntityIcon(type: state.userEntity.type),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(state.userEntity.name,
                            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
                        Text('${state.userLocations.length} locations',
                            style: AppText.small),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  const Text('Change',
                      style: TextStyle(
                          color: AppColors.skyText, fontWeight: FontWeight.w600, fontSize: 14)),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: 20),

        // 2 My vehicles
        const SectionLabel('My vehicles'),
        Card(
          child: Column(
            children: [
              for (final v in state.userVehicles) ...[
                _VehicleTile(vehicle: v),
                const Divider(height: 1, indent: 16, endIndent: 16),
              ],
              // 3 Add another vehicle
              ListTile(
                leading: const Icon(Icons.add, color: AppColors.skyText),
                title: Text(state.userVehicles.isEmpty ? 'Add a vehicle' : 'Add another vehicle',
                    style: const TextStyle(
                        color: AppColors.skyText, fontWeight: FontWeight.w600)),
                onTap: () => Navigator.of(context).push(
                    MaterialPageRoute(builder: (_) => const RegisterPlateScreen())),
              ),
            ],
          ),
        ),
        const SizedBox(height: 20),

        // Settings
        const SectionLabel('Settings'),
        Card(
          child: Column(
            children: [
              // 4 Gate notifications
              SwitchListTile(
                secondary: const Icon(Icons.notifications_active_outlined),
                title: const Text('Gate notifications'),
                subtitle: const Text('Entry and exit alerts', style: AppText.small),
                value: user.notifyGate,
                activeTrackColor: AppColors.sky,
                onChanged: (v) => _setNotifyGate(context, v),
              ),
              const Divider(height: 1, indent: 16, endIndent: 16),
              // 5 Change password
              ListTile(
                leading: const Icon(Icons.lock_outline),
                title: const Text('Change password'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => _changePassword(context),
              ),
              const Divider(height: 1, indent: 16, endIndent: 16),
              // Delete account
              ListTile(
                leading: const Icon(Icons.person_remove_outlined, color: AppColors.error),
                title: const Text('Delete account', style: TextStyle(color: AppColors.error)),
                onTap: () => _deleteAccount(context),
              ),
              const Divider(height: 1, indent: 16, endIndent: 16),
              // 6 Log out
              ListTile(
                leading: const Icon(Icons.logout, color: AppColors.error),
                title: const Text('Log out', style: TextStyle(color: AppColors.error)),
                onTap: () => _logOut(context),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Future<void> _setNotifyGate(BuildContext context, bool value) async {
    try {
      await AppScope.read(context).setNotifyGate(value);
    } on Object catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  Future<void> _deleteAccount(BuildContext context) async {
    final state = AppScope.read(context);
    final messenger = ScaffoldMessenger.of(context);
    if (state.userVehicles.isNotEmpty) {
      messenger.showSnackBar(const SnackBar(
          content: Text('Remove your vehicles first, then you can delete the account.')));
      return;
    }
    final password = await showDialog<String>(
      context: context,
      builder: (_) => const _DeleteAccountDialog(),
    );
    if (password == null) return;
    try {
      await state.deleteAccount(password);
      if (context.mounted) Navigator.of(context).popUntil((r) => r.isFirst);
    } on Object catch (e) {
      messenger.showSnackBar(SnackBar(content: Text(e.toString())));
    }
  }

  Future<void> _logOut(BuildContext context) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Log out?'),
        content: const Text('You will need your email and password to log in again. '
            'Your plate keeps working at the gate.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Log out', style: TextStyle(color: AppColors.error)),
          ),
        ],
      ),
    );
    if (ok == true && context.mounted) {
      Navigator.of(context).popUntil((r) => r.isFirst);
      AppScope.read(context).logOut();
    }
  }

  Future<void> _changePassword(BuildContext context) async {
    final changed = await showDialog<bool>(
      context: context,
      builder: (_) => const _ChangePasswordDialog(),
    );
    if (changed == true && context.mounted) {
      ScaffoldMessenger.of(context)
          .showSnackBar(const SnackBar(content: Text('Password changed.')));
    }
  }
}

class _VehicleTile extends StatelessWidget {
  const _VehicleTile({required this.vehicle});
  final Vehicle vehicle;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      title: Align(alignment: Alignment.centerLeft, child: PlateView(vehicle.plateNumber)),
      subtitle: Padding(
        padding: const EdgeInsets.only(top: 6),
        child: Text(vehicle.description.isEmpty ? 'No details' : vehicle.description,
            style: AppText.small),
      ),
      trailing: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          StatusChip(vehicle.status),
          PopupMenuButton<String>(
            tooltip: 'Vehicle options',
            onSelected: (value) async {
              final state = AppScope.read(context);
              if (value == 'edit') {
                Navigator.of(context).push(MaterialPageRoute(
                    builder: (_) => RegisterPlateScreen(vehicle: vehicle)));
              } else if (value == 'remove') {
                final ok = await showDialog<bool>(
                  context: context,
                  builder: (context) => AlertDialog(
                    title: Text('Remove ${vehicle.plateNumber}?'),
                    content: const Text('The gate will stop opening for this plate.'),
                    actions: [
                      TextButton(
                          onPressed: () => Navigator.pop(context, false),
                          child: const Text('Cancel')),
                      TextButton(
                          onPressed: () => Navigator.pop(context, true),
                          child: const Text('Remove',
                              style: TextStyle(color: AppColors.error))),
                    ],
                  ),
                );
                if (ok == true) {
                  try {
                    await state.removeVehicle(vehicle);
                  } on Object catch (e) {
                    if (context.mounted) {
                      ScaffoldMessenger.of(context)
                          .showSnackBar(SnackBar(content: Text(e.toString())));
                    }
                  }
                }
              }
            },
            itemBuilder: (_) => [
              if (vehicle.status != VehicleStatus.blocked)
                PopupMenuItem(
                  value: 'edit',
                  child: Text(vehicle.status == VehicleStatus.rejected
                      ? 'Edit and resubmit'
                      : 'Edit vehicle'),
                ),
              const PopupMenuItem(value: 'remove', child: Text('Remove vehicle')),
            ],
          ),
        ],
      ),
    );
  }
}

class _ChangePasswordDialog extends StatefulWidget {
  const _ChangePasswordDialog();

  @override
  State<_ChangePasswordDialog> createState() => _ChangePasswordDialogState();
}

class _ChangePasswordDialogState extends State<_ChangePasswordDialog> {
  final _current = TextEditingController();
  final _next = TextEditingController();
  String? _currentError;
  String? _nextError;

  @override
  void dispose() {
    _current.dispose();
    _next.dispose();
    super.dispose();
  }

  bool _busy = false;

  Future<void> _save() async {
    final next = _next.text;
    setState(() {
      _currentError = null;
      _nextError = (next.length < 8 || !next.contains(RegExp(r'\d')))
          ? 'Use 8+ characters with a number'
          : null;
    });
    if (_nextError != null || _busy) return;
    final state = AppScope.read(context);
    final navigator = Navigator.of(context);
    setState(() => _busy = true);
    try {
      await state.changePassword(_current.text, next);
      navigator.pop(true);
    } on ApiException catch (e) {
      if (mounted) {
        setState(() {
          if (e.status == 401) {
            _currentError = 'Current password is incorrect';
          } else {
            _nextError = e.message;
          }
        });
      }
    } on NetworkException catch (e) {
      if (mounted) setState(() => _currentError = e.message);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Change password'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          TextField(
            controller: _current,
            obscureText: true,
            decoration: InputDecoration(hintText: 'Current password', errorText: _currentError),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _next,
            obscureText: true,
            decoration: InputDecoration(hintText: 'New password', errorText: _nextError),
          ),
        ],
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')),
        TextButton(onPressed: _save, child: const Text('Save')),
      ],
    );
  }
}

class _DeleteAccountDialog extends StatefulWidget {
  const _DeleteAccountDialog();

  @override
  State<_DeleteAccountDialog> createState() => _DeleteAccountDialogState();
}

class _DeleteAccountDialogState extends State<_DeleteAccountDialog> {
  final _password = TextEditingController();

  @override
  void dispose() {
    _password.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Delete your account?'),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text('This removes your account and notifications for good. '
              'Enter your password to confirm.', style: AppText.bodyMuted),
          const SizedBox(height: 12),
          TextField(
            controller: _password,
            obscureText: true,
            decoration: const InputDecoration(hintText: 'Password'),
          ),
        ],
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
        TextButton(
          onPressed: () => Navigator.pop(context, _password.text),
          child: const Text('Delete', style: TextStyle(color: AppColors.error)),
        ),
      ],
    );
  }
}
