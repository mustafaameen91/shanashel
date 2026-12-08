import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'core/l10n/l10n.dart';
import 'core/locale/locale_controller.dart';
import 'core/router/app_router.dart';
import 'shared/widgets/app_background.dart';
import 'theme/app_theme.dart';

/// Root widget. Locale-driven direction: 'ar' → RTL, 'en' → LTR (BUILD-DOC 4.1).
class SeekerApp extends ConsumerWidget {
  const SeekerApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final locale = ref.watch(localeProvider);
    return MaterialApp.router(
      onGenerateTitle: (context) =>
          context.l10n.navSearch, // localized app title
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      routerConfig: appRouter,
      // Global blurred background painted behind EVERY route and transition.
      builder: (context, child) => AppBackground(child: child),
      locale: locale,
      supportedLocales: AppLocalizations.supportedLocales,
      localizationsDelegates: AppLocalizations.localizationsDelegates,
    );
  }
}
