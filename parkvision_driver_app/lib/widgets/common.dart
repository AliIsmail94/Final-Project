import 'package:flutter/material.dart';

import '../models/models.dart';
import '../theme/app_theme.dart';

/// The sky-blue "P" tile used as the app logo.
class BrandLogo extends StatelessWidget {
  const BrandLogo({super.key, this.size = 56});
  final double size;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: AppColors.sky,
        borderRadius: BorderRadius.circular(size * 0.26),
      ),
      alignment: Alignment.center,
      child: Text(
        'P',
        style: TextStyle(
          color: AppColors.graphite,
          fontSize: size * 0.5,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

/// "Plates always appear in the same plate style so they are easy to compare."
class PlateView extends StatelessWidget {
  const PlateView(this.plate, {super.key, this.large = false, this.error = false});
  final String plate;
  final bool large;
  final bool error;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: EdgeInsets.symmetric(horizontal: large ? 18 : 10, vertical: large ? 10 : 4),
      decoration: BoxDecoration(
        color: AppColors.onDark,
        borderRadius: BorderRadius.circular(large ? 10 : 6),
        border: Border.all(
            color: error ? AppColors.error : AppColors.graphite, width: large ? 2.2 : 1.6),
      ),
      child: Text(
        plate.isEmpty ? ' ' : plate,
        style: TextStyle(
          fontFamily: AppText.plateFamily,
          fontWeight: FontWeight.w700,
          fontSize: large ? 30 : 15,
          letterSpacing: large ? 2 : 1,
          color: error ? AppColors.error : AppColors.text,
        ),
      ),
    );
  }
}

/// Green Approved, amber Pending, red Rejected / Blocked — the same everywhere.
class StatusChip extends StatelessWidget {
  const StatusChip(this.status, {super.key});
  final VehicleStatus status;

  @override
  Widget build(BuildContext context) {
    final (fg, bg) = switch (status) {
      VehicleStatus.approved => (AppColors.success, AppColors.successSoft),
      VehicleStatus.pending => (AppColors.warningText, AppColors.warningSoft),
      VehicleStatus.rejected || VehicleStatus.blocked => (AppColors.error, AppColors.errorSoft),
    };
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(20)),
      child: Text(status.label,
          style: TextStyle(color: fg, fontSize: 12.5, fontWeight: FontWeight.w600)),
    );
  }
}

enum MessageTone { success, warning, error, info }

/// Success / waiting / error message boxes from the shared components.
class MessageBanner extends StatelessWidget {
  const MessageBanner({super.key, required this.tone, required this.text, this.title});
  final MessageTone tone;
  final String text;
  final String? title;

  @override
  Widget build(BuildContext context) {
    final (fg, bg, icon) = switch (tone) {
      MessageTone.success =>
        (AppColors.success, AppColors.successSoft, Icons.check_circle_outline),
      MessageTone.warning =>
        (AppColors.warningText, AppColors.warningSoft, Icons.schedule),
      MessageTone.error => (AppColors.error, AppColors.errorSoft, Icons.error_outline),
      MessageTone.info => (AppColors.skyText, AppColors.skySoft, Icons.info_outline),
    };
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: fg.withValues(alpha: 0.25)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: fg, size: 20),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (title != null)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 2),
                    child: Text(title!,
                        style: TextStyle(
                            color: fg, fontWeight: FontWeight.w600, fontSize: 14.5)),
                  ),
                Text(text, style: TextStyle(color: fg, fontSize: 14, height: 1.35)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Friendly message instead of a blank list (every list has an empty state).
class EmptyState extends StatelessWidget {
  const EmptyState({
    super.key,
    required this.icon,
    required this.title,
    required this.message,
    this.tone = MessageTone.info,
    this.action,
  });
  final IconData icon;
  final String title;
  final String message;
  final MessageTone tone;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final color = switch (tone) {
      MessageTone.error => AppColors.error,
      MessageTone.warning => AppColors.warning,
      MessageTone.success => AppColors.success,
      MessageTone.info => AppColors.textMuted,
    };
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 64,
            height: 64,
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.12),
              shape: BoxShape.circle,
            ),
            child: Icon(icon, color: color, size: 30),
          ),
          const SizedBox(height: 16),
          Text(title, style: AppText.heading, textAlign: TextAlign.center),
          const SizedBox(height: 6),
          Text(message, style: AppText.bodyMuted, textAlign: TextAlign.center),
          if (action != null) ...[const SizedBox(height: 20), action!],
        ],
      ),
    );
  }
}

class SectionLabel extends StatelessWidget {
  const SectionLabel(this.text, {super.key, this.trailing});
  final String text;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8, top: 4),
      child: Row(
        children: [
          Expanded(child: Text(text.toUpperCase(), style: AppText.label)),
          if (trailing != null) trailing!,
        ],
      ),
    );
  }
}

/// Simple progress bar for "x of y free".
class CapacityBar extends StatelessWidget {
  const CapacityBar({super.key, required this.free, required this.total, this.height = 8});
  final int free;
  final int total;
  final double height;

  @override
  Widget build(BuildContext context) {
    final ratio = total == 0 ? 0.0 : free / total;
    final color = ratio <= 0.25 ? AppColors.warning : AppColors.sky;
    return ClipRRect(
      borderRadius: BorderRadius.circular(height),
      child: LinearProgressIndicator(
        value: ratio,
        minHeight: height,
        backgroundColor: AppColors.border,
        valueColor: AlwaysStoppedAnimation(color),
      ),
    );
  }
}

String formatTime(DateTime t) =>
    '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}';

const _weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const _months = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];
const _longWeekdays = [
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'
];
const _longMonths = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December'
];

/// "Mon 26 Oct"
String formatShortDate(DateTime t) =>
    '${_weekdays[t.weekday - 1]} ${t.day} ${_months[t.month - 1]}';

/// "Monday 26 October"
String formatLongDate(DateTime t) =>
    '${_longWeekdays[t.weekday - 1]} ${t.day} ${_longMonths[t.month - 1]}';

/// "Today", "Yesterday" or "Mon 26 Oct"
String formatRelativeDay(DateTime t) {
  final now = DateTime.now();
  final today = DateTime(now.year, now.month, now.day);
  final day = DateTime(t.year, t.month, t.day);
  final diff = today.difference(day).inDays;
  if (diff == 0) return 'Today';
  if (diff == 1) return 'Yesterday';
  return formatShortDate(t);
}

String greeting() {
  final h = DateTime.now().hour;
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}
