import 'package:flutter/material.dart';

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
          borderRadius: BorderRadius.circular(Tokens.radiusM),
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
          minimumSize: const Size.fromHeight(52),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(Tokens.radiusS),
          ),
          textStyle: AppText.bodyL.copyWith(fontWeight: FontWeight.w600),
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
          borderRadius: BorderRadius.circular(Tokens.radiusS),
          borderSide: const BorderSide(color: Tokens.line),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(Tokens.radiusS),
          borderSide: const BorderSide(color: Tokens.line),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(Tokens.radiusS),
          borderSide: const BorderSide(color: Tokens.petrol, width: 1.5),
        ),
      ),
    );
  }
}
