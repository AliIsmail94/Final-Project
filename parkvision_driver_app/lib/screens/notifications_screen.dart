import 'package:flutter/material.dart';

import '../models/models.dart';
import '../state/app_state.dart';
import '../theme/app_theme.dart';
import '../widgets/common.dart';

/// Opened from the bell in the app bar.
class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  /// Remember what was unread when the screen opened, then mark it all read.
  final Set<AppNotification> _unreadAtOpen = {};

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final state = AppScope.read(context);
      setState(() => _unreadAtOpen
          .addAll(state.userNotifications.where((n) => !n.read)));
      state.markAllRead(); // PATCH /me/notifications/read
    });
  }

  @override
  Widget build(BuildContext context) {
    final items = AppScope.of(context).userNotifications;
    return Scaffold(
      appBar: AppBar(title: const Text('Notifications')),
      body: items.isEmpty
          ? const Center(
              child: EmptyState(
                icon: Icons.notifications_none,
                title: 'No notifications',
                message: 'Gate entries, exits and approval updates will appear here.',
              ),
            )
          : ListView.separated(
              padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
              itemCount: items.length,
              separatorBuilder: (_, __) => const SizedBox(height: 10),
              itemBuilder: (context, i) =>
                  _NotificationTile(items[i], unread: _unreadAtOpen.contains(items[i])),
            ),
    );
  }
}

class _NotificationTile extends StatelessWidget {
  const _NotificationTile(this.n, {required this.unread});
  final AppNotification n;
  final bool unread;

  @override
  Widget build(BuildContext context) {
    final (icon, color) = switch (n.kind) {
      NotificationKind.gateEntry => (Icons.login, AppColors.success),
      NotificationKind.gateExit => (Icons.logout, AppColors.textMuted),
      NotificationKind.approval => (Icons.verified_outlined, AppColors.success),
      NotificationKind.rejection => (Icons.cancel_outlined, AppColors.error),
      NotificationKind.spaces => (Icons.local_parking, AppColors.skyText),
    };
    return Card(
      color: !unread ? AppColors.surface : AppColors.skyWash,
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(
                  color: color.withValues(alpha: 0.12), borderRadius: BorderRadius.circular(10)),
              child: Icon(icon, color: color, size: 20),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(n.title,
                            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600)),
                      ),
                      Text('${formatRelativeDay(n.time)} ${formatTime(n.time)}',
                          style: AppText.small),
                    ],
                  ),
                  const SizedBox(height: 3),
                  Text(n.body, style: AppText.small),
                ],
              ),
            ),
            if (unread)
              Container(
                margin: const EdgeInsets.only(left: 8, top: 4),
                width: 8,
                height: 8,
                decoration: const BoxDecoration(color: AppColors.sky, shape: BoxShape.circle),
              ),
          ],
        ),
      ),
    );
  }
}
