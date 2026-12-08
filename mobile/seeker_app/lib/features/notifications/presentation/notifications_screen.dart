import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/l10n.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/glass.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../controller/notifications_controller.dart';
import 'widgets/notification_tile.dart';

/// Notification inbox. Content is mock for now; the push provider comes later.
class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});

  static const String path = '/notifications';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final items = ref.watch(notificationsProvider);
    final unread = ref.watch(unreadNotificationsProvider);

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
              child: items.isEmpty
                  ? EmptyState(
                      icon: AppIcons.bell,
                      title: l.notificationsEmptyTitle,
                      message: l.notificationsEmptyBody,
                    )
                  : ListView.separated(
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
                        onTap: () => ref
                            .read(notificationsProvider.notifier)
                            .markRead(items[i].id),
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
