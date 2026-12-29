import 'package:flutter/material.dart';

class AkfeenColors {
  AkfeenColors._();

  static const Color bg = Color(0xFF0B1F14);
  static const Color surface = Color(0xFF162F20);
  static const Color surfaceDark = Color(0xFF0D2318);
  static const Color gold = Color(0xFFC9A84C);
  static const Color goldLight = Color(0xFFE2C06E);
  static const Color ivory = Color(0xFFF0E6D3);
  static const Color muted = Color(0xFFC8B89A);
  static const Color border = Color(0x33C9A84C);
  static const Color emerald = Color(0xFF34D399);
  static const Color blue = Color(0xFF60A5FA);
  static const Color amber = Color(0xFFFBBF24);
  static const Color danger = Color(0xFFF87171);
  static const Color purple = Color(0xFFC084FC);
}

class AkfeenTheme {
  AkfeenTheme._();

  static ThemeData get dark {
    final base = ThemeData.dark(useMaterial3: true);
    return base.copyWith(
      scaffoldBackgroundColor: AkfeenColors.bg,
      colorScheme: const ColorScheme.dark(
        primary: AkfeenColors.gold,
        onPrimary: AkfeenColors.bg,
        secondary: AkfeenColors.goldLight,
        onSecondary: AkfeenColors.bg,
        surface: AkfeenColors.surface,
        onSurface: AkfeenColors.ivory,
        error: AkfeenColors.danger,
        onError: Colors.white,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: AkfeenColors.bg,
        foregroundColor: AkfeenColors.ivory,
        elevation: 0,
        centerTitle: false,
        titleTextStyle: TextStyle(
          color: AkfeenColors.ivory,
          fontSize: 18,
          fontWeight: FontWeight.w800,
        ),
      ),
      cardTheme: CardThemeData(
        color: AkfeenColors.surface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: AkfeenColors.border),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: AkfeenColors.bg,
        hintStyle: TextStyle(
          color: AkfeenColors.muted.withOpacity(0.5),
          fontSize: 13,
        ),
        labelStyle: const TextStyle(color: AkfeenColors.muted, fontSize: 13),
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: AkfeenColors.border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: AkfeenColors.gold, width: 1.4),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: AkfeenColors.danger),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: AkfeenColors.danger, width: 1.4),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: AkfeenColors.gold,
          foregroundColor: AkfeenColors.bg,
          minimumSize: const Size.fromHeight(48),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: AkfeenColors.gold,
          side: const BorderSide(color: AkfeenColors.border),
          minimumSize: const Size.fromHeight(44),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          textStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: AkfeenColors.surfaceDark,
        indicatorColor: AkfeenColors.gold.withOpacity(0.18),
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return TextStyle(
            fontSize: 11,
            fontWeight: selected ? FontWeight.w800 : FontWeight.w500,
            color: selected ? AkfeenColors.goldLight : AkfeenColors.muted,
          );
        }),
        iconTheme: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return IconThemeData(
            color: selected ? AkfeenColors.goldLight : AkfeenColors.muted,
          );
        }),
      ),
      dividerTheme: const DividerThemeData(
        color: Color(0x1AC9A84C),
        thickness: 1,
      ),
      snackBarTheme: SnackBarThemeData(
        backgroundColor: AkfeenColors.surfaceDark,
        contentTextStyle: const TextStyle(color: AkfeenColors.ivory),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12),
          side: const BorderSide(color: AkfeenColors.border),
        ),
        behavior: SnackBarBehavior.floating,
      ),
    );
  }
}

Color sessionStatusColor(String status) {
  switch (status) {
    case 'live':
      return AkfeenColors.emerald;
    case 'completed':
      return AkfeenColors.blue;
    case 'cancelled':
      return AkfeenColors.danger;
    default:
      return AkfeenColors.gold;
  }
}

String sessionStatusLabel(String status) {
  switch (status) {
    case 'live':
      return 'جارية الآن';
    case 'completed':
      return 'مكتملة';
    case 'cancelled':
      return 'ملغاة';
    default:
      return 'مجدولة';
  }
}

String roleLabelAr(String role) {
  switch (role) {
    case 'admin':
      return 'مدير النظام';
    case 'teacher':
      return 'معلم';
    case 'parent':
      return 'ولي أمر';
    default:
      return 'طالب';
  }
}

Color roleColor(String role) {
  switch (role) {
    case 'admin':
      return AkfeenColors.amber;
    case 'teacher':
      return AkfeenColors.blue;
    case 'parent':
      return AkfeenColors.emerald;
    default:
      return AkfeenColors.gold;
  }
}
