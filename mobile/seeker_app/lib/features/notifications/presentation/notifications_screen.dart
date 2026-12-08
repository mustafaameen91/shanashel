import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/l10n.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/glass.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import 'package:go_router/go_router.dart';

import '../../auth/controller/auth_controller.dart';
import '../../auth/presentation/auth_screen.dart';
import '../../listing_detail/presentation/listing_detail_screen.dart';
import '../../support/presentation/support_screen.dart';
import '../../viewings/presentation/my_viewings_screen.dart';
import '../controller/notifications_controller.dart';
import 'widgets/notification_tile.dart';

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
            _TopBar(
              title: l.notificationsTitle,
              action: unread == 0
                  ? null
                  : _MarkAllButton(
                      label: l.markAllRead,
                      onTap: () => ref
                          .read(notificationsProvider.notifier)
                          .markAllRead(),
                    ),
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

class _TopBar extends StatelessWidget {
  const _TopBar({required this.title, this.action});
  final String title;
  final Widget? action;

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
          // Balances the back button; holds the optional action.
          SizedBox(
            width: 46,
            child: action == null
                ? null
                : Align(
                    alignment: AlignmentDirectional.centerEnd,
                    child: action,
                  ),
          ),
        ],
      ),
    );
  }
}

class _MarkAllButton extends StatelessWidget {
  const _MarkAllButton({required this.label, required this.onTap});
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Tooltip(
        message: label,
        child: const Icon(AppIcons.check, size: 24, color: Tokens.petrol),
      ),
    );
  }
}
