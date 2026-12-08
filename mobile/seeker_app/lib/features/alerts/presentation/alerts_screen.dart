import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/l10n.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../controller/alerts_controller.dart';
import 'new_alert_screen.dart';
import 'widgets/alert_card.dart';
import '../../../shared/widgets/sub_page_header.dart';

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
            SubPageHeader(title: l.toolSavedAlerts),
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
