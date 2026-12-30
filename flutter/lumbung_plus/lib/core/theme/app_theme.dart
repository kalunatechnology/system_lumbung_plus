import 'package:flutter/material.dart';

/// Design System Sistem Lumbung Plus — 100% sesuai spesifikasi 33 file SVG mobile.
class AppColors {
  static const Color background = Color(0xFFF4F5F7);
  static const Color surface = Color(0xFFFFFFFF);
  static const Color inputBg = Color(0xFFFAFAFB);
  static const Color border = Color(0xFFE2E2E2);
  static const Color primaryDark = Color(0xFF272B30);
  static const Color darkGradientStart = Color(0xFF2E3135);
  static const Color darkGradientEnd = Color(0xFF000000);
  static const Color textPrimary = Color(0xFF000000);
  static const Color textDark = Color(0xFF1F2328);
  static const Color textSecondary = Color(0xFF7F7F7F);
  static const Color textMuted = Color(0xFF7A8188);
  static const Color iconMuted = Color(0xFF7A8188);
  static const Color iconSurface = Color(0xFFF4F5F7);
  static const Color textOnDark = Color(0xFFF9FBFF);

  // Semantic Tone Colors
  static const Color greenBg = Color(0xFFEAF7EE);
  static const Color greenText = Color(0xFF1E7E34);
  static const Color amberBg = Color(0xFFFFF4E5);
  static const Color amberText = Color(0xFFB25E09);
  static const Color redBg = Color(0xFFFDECEC);
  static const Color redText = Color(0xFFC62828);
  static const Color neutralBg = Color(0xFFF1F3F5);
  static const Color neutralText = Color(0xFF525860);
}

class AppRadius {
  static const double card = 17.5;
  static const double button = 10.0;
  static const double input = 10.0;
  static const double iconBox = 9.0;
  static const double navPill = 24.0;
  static const double sheet = 20.0;
}

class AppTheme {
  static ThemeData get light {
    return ThemeData(
      useMaterial3: true,
      scaffoldBackgroundColor: AppColors.background,
      colorScheme: ColorScheme.fromSeed(
        seedColor: AppColors.primaryDark,
        primary: AppColors.primaryDark,
        surface: AppColors.surface,
        error: AppColors.redText,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: AppColors.surface,
        foregroundColor: AppColors.textPrimary,
        elevation: 0,
        scrolledUnderElevation: 0,
        surfaceTintColor: Colors.transparent,
      ),
      cardTheme: CardThemeData(
        color: AppColors.surface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppRadius.card),
          side: const BorderSide(color: AppColors.border, width: 1),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: AppColors.inputBg,
        isDense: true,
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        hintStyle: const TextStyle(color: AppColors.textMuted, fontSize: 13),
        labelStyle: const TextStyle(color: AppColors.textMuted, fontSize: 13),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppRadius.input),
          borderSide: const BorderSide(color: AppColors.border, width: 0.8),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppRadius.input),
          borderSide: const BorderSide(color: AppColors.border, width: 0.8),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(AppRadius.input),
          borderSide: const BorderSide(color: AppColors.primaryDark, width: 1.2),
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: AppColors.primaryDark,
          foregroundColor: Colors.white,
          elevation: 0,
          minimumSize: const Size(0, 42),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppRadius.button),
          ),
          textStyle: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          backgroundColor: AppColors.inputBg,
          foregroundColor: AppColors.textPrimary,
          side: const BorderSide(color: AppColors.border, width: 0.8),
          minimumSize: const Size(0, 40),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(AppRadius.button),
          ),
          textStyle: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
        ),
      ),
      dividerTheme: const DividerThemeData(
        color: AppColors.border,
        thickness: 0.8,
        space: 1,
      ),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: AppColors.surface,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(AppRadius.sheet)),
        ),
      ),
    );
  }
}
