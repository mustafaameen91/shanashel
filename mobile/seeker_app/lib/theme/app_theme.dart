import 'package:flutter/material.dart';

import 'app_icons.dart';
import 'app_text.dart';
import 'tokens.g.dart';

/// Assembles [ThemeData] from the generated [Tokens] + [AppText].
/// One light theme for now; a dark theme can be added the same way later.
class AppTheme {
  AppTheme._();

  static ThemeData light() {
    final scheme =
        ColorScheme.fromSeed(
          seedColor: Tokens.petrol,
          brightness: Brightness.light,
        ).copyWith(
          primary: Tokens.petrol,
          onPrimary: Colors.white,
          secondary: Tokens.petrolDeep,
          onSecondary: Colors.white,
          surface: Tokens.surface,
          onSurface: Tokens.ink,
          error: Tokens.flag,
          onError: Colors.white,
          outline: Tokens.line,
          outlineVariant: Tokens.line,
        );

    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor:
          Colors.transparent, // global bg image shows via AppShell
      splashFactory: InkSparkle.splashFactory,
      textTheme: TextTheme(
        displayLarge: AppText.displayL,
        displayMedium: AppText.displayS,
        titleLarge: AppText.title,
        bodyLarge: AppText.bodyL,
        bodyMedium: AppText.body,
        bodySmall: AppText.caption,
        labelSmall: AppText.micro,
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: Tokens.paper,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        centerTitle: false,
        titleTextStyle: AppText.title,
        foregroundColor: Tokens.ink,
      ),
      dividerTheme: const DividerThemeData(
        color: Tokens.line,
        thickness: 1,
        space: 1,
      ),
      cardTheme: CardThemeData(
        color: Tokens.surface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(Tokens.radiusL),
        ),
      ),
      iconTheme: const IconThemeData(size: 20, color: Tokens.ink),
      // Same direction-aware back arrow as the custom top bars.
      actionIconTheme: ActionIconThemeData(
        backButtonIconBuilder: (_) => const Icon(AppIcons.back, size: 22),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: Tokens.ink,
        contentTextStyle: AppText.body.copyWith(color: Colors.white),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(Tokens.radiusM),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: Tokens.surface,
        selectedColor: Tokens.petrol.withValues(alpha: 0.12),
        side: const BorderSide(color: Tokens.line),
        labelStyle: AppText.caption.copyWith(color: Tokens.ink),
        padding: const EdgeInsets.symmetric(horizontal: Tokens.sSm),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(Tokens.radiusFull),
        ),
      ),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: Tokens.surface,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(
            top: Radius.circular(Tokens.radiusXl),
          ),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: Tokens.surface,
        surfaceTintColor: Colors.transparent,
        indicatorColor: Tokens.petrol.withValues(alpha: 0.12),
        elevation: 0,
        height: 64,
        labelTextStyle: WidgetStatePropertyAll(
          AppText.micro.copyWith(fontSize: 12),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: Tokens.petrol,
          foregroundColor: Colors.white,
          minimumSize: const Size(0, 46),
          padding: const EdgeInsets.symmetric(horizontal: Tokens.sXl),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(Tokens.radiusM),
          ),
          textStyle: AppText.label,
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: Tokens.petrol,
          side: const BorderSide(color: Tokens.line),
          backgroundColor: Tokens.surface,
          minimumSize: const Size(0, 44),
          padding: const EdgeInsets.symmetric(horizontal: Tokens.sLg),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(Tokens.radiusM),
          ),
          textStyle: AppText.label,
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: Tokens.petrol,
          textStyle: AppText.label,
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Tokens.surface,
        hintStyle: AppText.body.copyWith(color: Tokens.slate),
        contentPadding: const EdgeInsets.symmetric(
          horizontal: Tokens.sLg,
          vertical: Tokens.sMd,
        ),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(Tokens.radiusM),
          borderSide: const BorderSide(color: Tokens.line),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(Tokens.radiusM),
          borderSide: const BorderSide(color: Tokens.line),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(Tokens.radiusM),
          borderSide: const BorderSide(color: Tokens.petrol, width: 1.5),
        ),
      ),
    );
  }
}
