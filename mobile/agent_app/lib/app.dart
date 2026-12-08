import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'dev_nav.dart'; // TEMP
import 'router.dart';
import 'shared/widgets/brand_background.dart';
import 'theme/app_theme.dart';

/// Agent companion app root. Arabic-first, forced RTL.
class AgentApp extends ConsumerWidget {
  const AgentApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);
    return MaterialApp.router(
      title: 'شناشيل — الوكيل',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      routerConfig: router,
      builder: (context, child) => Directionality(
        textDirection: TextDirection.rtl,
        child: DevNav(child: BrandBackground(child: child)), // TEMP DevNav
      ),
    );
  }
}
