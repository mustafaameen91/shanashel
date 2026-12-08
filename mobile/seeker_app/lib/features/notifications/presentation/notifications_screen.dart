import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/l10n.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/tokens.g.dart';
import 'package:go_router/go_router.dart';

import '../../auth/controller/auth_controller.dart';
import '../../auth/presentation/auth_screen.dart';
import '../../listing_detail/presentation/listing_detail_screen.dart';
import '../../support/presentation/support_screen.dart';
import '../../viewings/presentation/my_viewings_screen.dart';
import '../controller/notifications_controller.dart';
import 'widgets/notification_tile.dart';
import '../../../shared/widgets/sub_page_header.dart';

/// Notification inbox (GET /me/notifications). No push yet: items appear when
/// the screen or app refreshes.
class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});

  static const String path = '/notifications';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final items = ref.watch(notificationsProvider);
    final unread = ref.watch(unreadNotificationsProvider);
    final signedIn = ref.watch(authControllerProvider).asData?.value != null;

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            SubPageHeader(
              title: l.notificationsTitle,
              actions: [
                if (unread > 0)
                  HeaderChip(
                    icon: AppIcons.check,
                    color: Tokens.petrol,
                    semanticLabel: l.markAllRead,
                    onTap: () =>
                        ref.read(notificationsProvider.notifier).markAllRead(),
                  ),
              ],
            ),
            Expanded(
              child: !signedIn
                  ? EmptyState(
                      icon: AppIcons.bell,
                      title: l.notificationsSignInTitle,
                      message: l.notificationsSignInBody,
                      actionLabel: l.authLogin,
                      onAction: () => context.push(AuthScreen.path),
                    )
                  : items.isEmpty
                  ? EmptyState(
                      icon: AppIcons.bell,
                      title: l.notificationsEmptyTitle,
                      message: l.notificationsEmptyBody,
                      actionLabel: l.retry,
                      onAction: () =>
                          ref.read(notificationsProvider.notifier).refresh(),
                    )
                  : RefreshIndicator(
                      color: Tokens.petrol,
                      onRefresh: () =>
                          ref.read(notificationsProvider.notifier).refresh(),
                      child: ListView.separated(
                        padding: const EdgeInsets.fromLTRB(
                          Tokens.sLg,
                          Tokens.sSm,
                          Tokens.sLg,
                          Tokens.s3xl,
                        ),
                        itemCount: items.length,
                        separatorBuilder: (_, _) =>
                            const SizedBox(height: Tokens.sMd),
                        itemBuilder: (context, i) => NotificationTile(
                          notification: items[i],
                          onTap: () {
                            final n = items[i];
                            ref
                                .read(notificationsProvider.notifier)
                                .markRead(n.id);
                            switch (n.targetType) {
                              case 'listing':
                                context.push(
                                  '${ListingDetailScreen.path}/${n.targetId}',
                                );
                              case 'viewing':
                                context.push(MyViewingsScreen.path);
                              case 'ticket':
                                context.push(SupportScreen.path);
                            }
                          },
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
