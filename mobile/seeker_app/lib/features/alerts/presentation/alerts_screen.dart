import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/l10n.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/glass.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../controller/alerts_controller.dart';
import 'new_alert_screen.dart';
import 'widgets/alert_card.dart';

/// Saved alerts: notify me when a broker/developer/project posts a property.
class AlertsScreen extends ConsumerWidget {
  const AlertsScreen({super.key});

  static const String path = '/alerts';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final alerts = ref.watch(alertsProvider);

    void openNew() => context.push(NewAlertScreen.path);

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            _TopBar(title: l.toolSavedAlerts),
            Expanded(
              child: alerts.isEmpty
                  ? EmptyState(
                      icon: AppIcons.savedAlerts,
                      title: l.alertsEmptyTitle,
                      message: l.alertsEmptyBody,
                      actionLabel: l.alertCreate,
                      onAction: openNew,
                    )
                  : ListView.separated(
                      padding: const EdgeInsets.fromLTRB(
                        Tokens.sLg,
                        Tokens.sSm,
                        Tokens.sLg,
                        Tokens.s3xl,
                      ),
                      itemCount: alerts.length,
                      separatorBuilder: (_, _) =>
                          const SizedBox(height: Tokens.sMd),
                      itemBuilder: (context, i) => AlertCard(
                        alert: alerts[i],
                        onDelete: () {
                          ref
                              .read(alertsProvider.notifier)
                              .remove(alerts[i].id);
                          ScaffoldMessenger.of(context)
                            ..hideCurrentSnackBar()
                            ..showSnackBar(
                              SnackBar(content: Text(l.alertRemoved)),
                            );
                        },
                      ),
                    ),
            ),
            if (alerts.isNotEmpty)
              SafeArea(
                top: false,
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(
                    Tokens.sLg,
                    0,
                    Tokens.sLg,
                    Tokens.sMd,
                  ),
                  child: FilledButton.icon(
                    onPressed: openNew,
                    icon: const Icon(AppIcons.add, size: 20),
                    label: Text(l.alertCreate),
                    style: FilledButton.styleFrom(
                      backgroundColor: Tokens.petrol,
                      foregroundColor: Colors.white,
                      minimumSize: const Size.fromHeight(52),
                      textStyle: AppText.bodyL.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(Tokens.radiusFull),
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _TopBar extends StatelessWidget {
  const _TopBar({required this.title});
  final String title;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        Tokens.sLg,
        Tokens.sSm,
        Tokens.sLg,
        Tokens.sSm,
      ),
      child: Row(
        children: [
          GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () => Navigator.of(context).maybePop(),
            child: const GlassSurface(
              circle: true,
              padding: EdgeInsets.all(Tokens.sMd),
              child: Icon(AppIcons.back, size: 22, color: Tokens.ink),
            ),
          ),
          Expanded(
            child: Text(
              title,
              textAlign: TextAlign.center,
              style: AppText.title,
            ),
          ),
          const SizedBox(width: 46), // balances the back button
        ],
      ),
    );
  }
}
