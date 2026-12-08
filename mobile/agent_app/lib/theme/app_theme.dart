import 'package:flutter/material.dart';

import 'app_colors.dart';
import 'app_sizes.dart';
import 'app_text.dart';
import 'tokens.g.dart';

/// Assembles [ThemeData] from the generated [Tokens] + [AppText]: the dashboard palette
/// (petrol/emerald on a paper canvas, white radius-24 cards, soft shadows).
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
          secondary: Tokens.emerald,
          onSecondary: Colors.white,
          surface: Tokens.surface,
          onSurface: Tokens.ink,
          onSurfaceVariant: Tokens.slate,
          error: Tokens.flag,
          onError: Colors.white,
          outline: Tokens.line,
          outlineVariant: Tokens.line,
        );
    final control = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(AppSizes.controlRadius),
    );
    OutlineInputBorder field(Color c, [double w = 1]) => OutlineInputBorder(
      borderRadius: BorderRadius.circular(AppSizes.controlRadius),
      borderSide: BorderSide(color: c, width: w),
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: scheme,
      scaffoldBackgroundColor: Colors.transparent, // BrandBackground paints the canvas
      splashFactory: InkSparkle.splashFactory,
      textTheme: TextTheme(
        displayLarge: AppText.displayL,
        displayMedium: AppText.displayS,
        titleLarge: AppText.title,
        titleMedium: AppText.bodyL.copyWith(fontWeight: FontWeight.w600),
        bodyLarge: AppText.bodyL,
        bodyMedium: AppText.body,
        bodySmall: AppText.caption,
        labelLarge: AppText.body.copyWith(fontWeight: FontWeight.w600),
        labelMedium: AppText.caption.copyWith(fontWeight: FontWeight.w600),
        labelSmall: AppText.micro,
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: Colors.transparent,
        surfaceTintColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: AppText.title,
        foregroundColor: Tokens.ink,
        iconTheme: const IconThemeData(color: Tokens.ink, size: AppSizes.iconLg),
      ),
      iconTheme: const IconThemeData(color: Tokens.slate, size: AppSizes.iconMd),
      dividerTheme: const DividerThemeData(color: Tokens.line, thickness: 1, space: 1),
      cardTheme: CardThemeData(
        color: Tokens.surface,
        elevation: 0,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(AppSizes.cardRadius),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: Tokens.surface,
        surfaceTintColor: Colors.transparent,
        indicatorColor: AppColors.tint(Tokens.emerald, 0.16),
        elevation: 0,
        height: 66,
        iconTheme: WidgetStateProperty.resolveWith(
          (s) => IconThemeData(
            size: AppSizes.iconLg,
            color: s.contains(WidgetState.selected) ? Tokens.petrol : Tokens.slate,
          ),
        ),
        labelTextStyle: WidgetStateProperty.resolveWith(
          (s) => AppText.caption.copyWith(
            fontSize: Tokens.fsMicro + 1,
            fontWeight: s.contains(WidgetState.selected) ? FontWeight.w700 : FontWeight.w500,
            color: s.contains(WidgetState.selected) ? Tokens.petrol : Tokens.slate,
          ),
        ),
      ),
      badgeTheme: BadgeThemeData(
        backgroundColor: Tokens.flag,
        textColor: Colors.white,
        textStyle: AppText.micro.copyWith(fontWeight: FontWeight.w700),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: Tokens.petrol,
          foregroundColor: Colors.white,
          minimumSize: const Size(AppSizes.touch, AppSizes.buttonHeight),
          shape: control,
          textStyle: AppText.body.copyWith(fontWeight: FontWeight.w600),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: Tokens.ink,
          minimumSize: const Size(AppSizes.touch, AppSizes.buttonHeight),
          side: const BorderSide(color: Tokens.line),
          shape: control,
          textStyle: AppText.body.copyWith(fontWeight: FontWeight.w600),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: Tokens.petrol,
          minimumSize: const Size(AppSizes.touch, AppSizes.touch),
          textStyle: AppText.body.copyWith(fontWeight: FontWeight.w600),
        ),
      ),
      floatingActionButtonTheme: const FloatingActionButtonThemeData(
        backgroundColor: Tokens.petrol,
        foregroundColor: Colors.white,
      ),
      chipTheme: ChipThemeData(
        backgroundColor: Tokens.surface,
        selectedColor: AppColors.tint(Tokens.petrol),
        side: const BorderSide(color: Tokens.line),
        labelStyle: AppText.caption.copyWith(color: Tokens.ink, fontWeight: FontWeight.w600),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Tokens.radiusFull)),
        showCheckmark: false,
      ),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: Tokens.surface,
        surfaceTintColor: Colors.transparent,
        showDragHandle: true,
        dragHandleColor: Tokens.line,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(AppSizes.cardRadius)),
        ),
      ),
      dialogTheme: DialogThemeData(
        backgroundColor: Tokens.surface,
        surfaceTintColor: Colors.transparent,
        titleTextStyle: AppText.title,
        contentTextStyle: AppText.body,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppSizes.cardRadius)),
      ),
      snackBarTheme: SnackBarThemeData(
        behavior: SnackBarBehavior.floating,
        backgroundColor: Tokens.ink,
        actionTextColor: Tokens.emerald,
        contentTextStyle: AppText.body.copyWith(color: Colors.white),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppSizes.controlRadius)),
      ),
      progressIndicatorTheme: const ProgressIndicatorThemeData(color: Tokens.petrol),
      switchTheme: SwitchThemeData(
        thumbColor: WidgetStateProperty.resolveWith(
          (s) => s.contains(WidgetState.selected) ? Colors.white : Tokens.slate,
        ),
        trackColor: WidgetStateProperty.resolveWith(
          (s) => s.contains(WidgetState.selected) ? Tokens.petrol : Tokens.line,
        ),
      ),
      datePickerTheme: DatePickerThemeData(
        backgroundColor: Tokens.surface,
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppSizes.cardRadius)),
      ),
      timePickerTheme: TimePickerThemeData(
        backgroundColor: Tokens.surface,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(AppSizes.cardRadius)),
      ),
      textSelectionTheme: TextSelectionThemeData(
        cursorColor: Tokens.petrol,
        selectionColor: AppColors.tint(Tokens.emerald, 0.3),
        selectionHandleColor: Tokens.petrol,
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Tokens.surface,
        hintStyle: AppText.body.copyWith(color: Tokens.slate),
        labelStyle: AppText.body.copyWith(color: Tokens.slate),
        contentPadding: const EdgeInsets.symmetric(horizontal: Tokens.sLg, vertical: Tokens.sMd),
        border: field(Tokens.line),
        enabledBorder: field(Tokens.line),
        focusedBorder: field(Tokens.petrol, 1.5),
        errorBorder: field(Tokens.flag),
      ),
    );
  }
}
