import 'package:flutter/material.dart';

/// Colours and type from the storyboard (page 5, "Design").
///
/// Every colour used in the app is defined here. Screens never use hex values.
class AppColors {
  AppColors._();

  // Storyboard palette
  static const graphite = Color(0xFF2B2F36); // primary buttons, selected states
  static const sky = Color(0xFF38BDF8); // accent: logo, progress, focus, switches
  static const background = Color(0xFFF3F4F6);
  static const text = Color(0xFF1C1F24);
  static const success = Color(0xFF2E7D4F); // Approved
  static const warning = Color(0xFFE9A23B); // Pending
  static const error = Color(0xFFC0392B); // Rejected / Denied

  // Neutrals
  static const surface = Color(0xFFFFFFFF);
  static const textMuted = Color(0xFF6B7280);
  static const border = Color(0xFFE5E7EB);
  static const onDark = Color(0xFFFFFFFF);

  // Text-safe shades. Sky and amber are too light to read as text on white
  // (about 2:1 contrast), so links and amber labels use darker shades.
  static const skyText = Color(0xFF0284C7);
  static const warningText = Color(0xFF9A6312);

  // Soft backgrounds for chips and banners
  static const successSoft = Color(0xFFE7F3EC);
  static const warningSoft = Color(0xFFFDF3E3);
  static const errorSoft = Color(0xFFF9E7E5);
  static const skySoft = Color(0xFFE6F6FE);
  static const skyWash = Color(0xFFF5FBFF); // unread rows
}

/// Title 26 · Heading 18 · Body 15 · Label 12.
///
/// Space Grotesk for titles and headings (gives the brand its character),
/// IBM Plex Sans for body text (very readable at small sizes),
/// JetBrains Mono for plates.
class AppText {
  AppText._();

  static const fontFamily = 'IBMPlexSans';
  static const displayFamily = 'SpaceGrotesk';
  static const plateFamily = 'JetBrainsMono';

  static const title = TextStyle(
      fontFamily: displayFamily,
      fontSize: 26,
      fontWeight: FontWeight.w700,
      letterSpacing: -0.3,
      color: AppColors.text,
      height: 1.2);
  static const heading = TextStyle(
      fontFamily: displayFamily,
      fontSize: 18,
      fontWeight: FontWeight.w600,
      color: AppColors.text,
      height: 1.3);
  static const body = TextStyle(fontSize: 15, color: AppColors.text, height: 1.4);
  static const bodyMuted =
      TextStyle(fontSize: 15, color: AppColors.textMuted, height: 1.4);
  static const small = TextStyle(fontSize: 13, color: AppColors.textMuted, height: 1.35);
  static const label = TextStyle(
      fontSize: 12,
      fontWeight: FontWeight.w600,
      letterSpacing: 0.8,
      color: AppColors.textMuted);
  static const link =
      TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: AppColors.skyText);
}

ThemeData buildAppTheme() {
  // Defined by hand (not generated from a seed) so no Material 3 tints creep
  // into dialogs, sheets, menus or switches.
  const scheme = ColorScheme(
    brightness: Brightness.light,
    primary: AppColors.graphite,
    onPrimary: AppColors.onDark,
    primaryContainer: AppColors.skySoft,
    onPrimaryContainer: AppColors.text,
    secondary: AppColors.sky,
    onSecondary: AppColors.graphite,
    secondaryContainer: AppColors.skySoft,
    onSecondaryContainer: AppColors.text,
    tertiary: AppColors.skyText,
    onTertiary: AppColors.onDark,
    error: AppColors.error,
    onError: AppColors.onDark,
    errorContainer: AppColors.errorSoft,
    onErrorContainer: AppColors.error,
    surface: AppColors.surface,
    onSurface: AppColors.text,
    onSurfaceVariant: AppColors.textMuted,
    surfaceContainerLowest: AppColors.surface,
    surfaceContainerLow: AppColors.surface,
    surfaceContainer: AppColors.surface,
    surfaceContainerHigh: AppColors.surface,
    surfaceContainerHighest: AppColors.background,
    outline: AppColors.border,
    outlineVariant: AppColors.border,
    shadow: Colors.black,
    scrim: Colors.black,
    inverseSurface: AppColors.graphite,
    onInverseSurface: AppColors.onDark,
    inversePrimary: AppColors.sky,
    surfaceTint: Colors.transparent,
  );

  final rounded10 = RoundedRectangleBorder(borderRadius: BorderRadius.circular(10));
  final inputBorder = OutlineInputBorder(
    borderRadius: BorderRadius.circular(10),
    borderSide: const BorderSide(color: AppColors.border),
  );
  const buttonText = TextStyle(
      fontFamily: AppText.fontFamily, fontSize: 15, fontWeight: FontWeight.w600);

  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    fontFamily: AppText.fontFamily,
    scaffoldBackgroundColor: AppColors.background,
    canvasColor: AppColors.surface,
    splashFactory: InkRipple.splashFactory,
    textSelectionTheme: TextSelectionThemeData(
      cursorColor: AppColors.skyText,
      selectionColor: AppColors.sky.withValues(alpha: 0.3),
      selectionHandleColor: AppColors.sky,
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: AppColors.background,
      foregroundColor: AppColors.text,
      elevation: 0,
      scrolledUnderElevation: 0,
      surfaceTintColor: Colors.transparent,
      centerTitle: false,
      titleTextStyle: TextStyle(
          fontFamily: AppText.displayFamily,
          fontSize: 18,
          fontWeight: FontWeight.w600,
          color: AppColors.text),
    ),
    cardTheme: CardThemeData(
      color: AppColors.surface,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: const BorderSide(color: AppColors.border),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: AppColors.surface,
      hoverColor: Colors.transparent,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      border: inputBorder,
      enabledBorder: inputBorder,
      focusedBorder: inputBorder.copyWith(
          borderSide: const BorderSide(color: AppColors.sky, width: 1.6)),
      errorBorder: inputBorder.copyWith(
          borderSide: const BorderSide(color: AppColors.error, width: 1.4)),
      focusedErrorBorder: inputBorder.copyWith(
          borderSide: const BorderSide(color: AppColors.error, width: 1.6)),
      errorStyle: const TextStyle(color: AppColors.error, fontSize: 12.5),
      hintStyle: const TextStyle(color: AppColors.textMuted),
      helperStyle: const TextStyle(color: AppColors.textMuted, fontSize: 12.5),
      prefixIconColor: AppColors.textMuted,
      suffixIconColor: AppColors.textMuted,
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: AppColors.graphite,
        foregroundColor: AppColors.onDark,
        disabledBackgroundColor: AppColors.border,
        disabledForegroundColor: AppColors.textMuted,
        minimumSize: const Size.fromHeight(50),
        textStyle: buttonText,
        shape: rounded10,
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: AppColors.text,
        backgroundColor: AppColors.surface,
        minimumSize: const Size.fromHeight(50),
        side: const BorderSide(color: AppColors.border),
        textStyle: buttonText,
        shape: rounded10,
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: AppColors.text,
        textStyle: const TextStyle(
            fontFamily: AppText.fontFamily, fontSize: 14, fontWeight: FontWeight.w600),
      ),
    ),
    segmentedButtonTheme: SegmentedButtonThemeData(
      style: SegmentedButton.styleFrom(
        backgroundColor: AppColors.surface,
        foregroundColor: AppColors.text,
        selectedBackgroundColor: AppColors.graphite,
        selectedForegroundColor: AppColors.onDark,
        side: const BorderSide(color: AppColors.border),
        textStyle: const TextStyle(
            fontFamily: AppText.fontFamily, fontSize: 14, fontWeight: FontWeight.w600),
      ),
    ),
    switchTheme: SwitchThemeData(
      thumbColor: WidgetStateProperty.resolveWith((s) =>
          s.contains(WidgetState.selected) ? AppColors.onDark : AppColors.textMuted),
      trackColor: WidgetStateProperty.resolveWith((s) =>
          s.contains(WidgetState.selected) ? AppColors.sky : AppColors.background),
      trackOutlineColor: WidgetStateProperty.resolveWith((s) =>
          s.contains(WidgetState.selected) ? AppColors.sky : AppColors.border),
    ),
    radioTheme: RadioThemeData(
      fillColor: WidgetStateProperty.resolveWith((s) =>
          s.contains(WidgetState.selected) ? AppColors.sky : AppColors.textMuted),
    ),
    progressIndicatorTheme: const ProgressIndicatorThemeData(
      color: AppColors.sky,
      linearTrackColor: AppColors.border,
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: AppColors.surface,
      surfaceTintColor: Colors.transparent,
      indicatorColor: AppColors.skySoft,
      height: 68,
      iconTheme: WidgetStateProperty.resolveWith((s) => IconThemeData(
          color: s.contains(WidgetState.selected) ? AppColors.text : AppColors.textMuted)),
      labelTextStyle: WidgetStateProperty.resolveWith((states) => TextStyle(
            fontFamily: AppText.fontFamily,
            fontSize: 12,
            fontWeight:
                states.contains(WidgetState.selected) ? FontWeight.w600 : FontWeight.w500,
            color: states.contains(WidgetState.selected)
                ? AppColors.text
                : AppColors.textMuted,
          )),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: AppColors.surface,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      titleTextStyle: AppText.heading,
      contentTextStyle: AppText.bodyMuted,
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: AppColors.surface,
      surfaceTintColor: Colors.transparent,
      dragHandleColor: AppColors.border,
      showDragHandle: true,
    ),
    popupMenuTheme: PopupMenuThemeData(
      color: AppColors.surface,
      surfaceTintColor: Colors.transparent,
      shape: rounded10,
      textStyle: AppText.body,
    ),
    listTileTheme: const ListTileThemeData(
      iconColor: AppColors.textMuted,
      textColor: AppColors.text,
    ),
    badgeTheme: const BadgeThemeData(
      backgroundColor: AppColors.error,
      textColor: AppColors.onDark,
    ),
    dividerTheme: const DividerThemeData(color: AppColors.border, space: 1),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: AppColors.graphite,
      contentTextStyle: const TextStyle(
          fontFamily: AppText.fontFamily, fontSize: 14, color: AppColors.onDark),
      shape: rounded10,
    ),
  );
}
