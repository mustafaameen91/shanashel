import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../features/notifications/badges.dart';
import '../../features/notifications/notifications_screen.dart';
import '../../theme/app_icons.dart';

/// App-bar bell with the real unread count (polled /notifications/badges).
class NotificationBell extends ConsumerWidget {
  const NotificationBell({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final unread = ref.watch(badgesProvider.select((b) => b.unread));
    return IconButton(
      tooltip: unread > 0 ? 'الإشعارات ($unread غير مقروء)' : 'الإشعارات',
      onPressed: () => context.push(NotificationsScreen.path),
      icon: Badge(
        isLabelVisible: unread > 0,
        label: Text(unread > 99 ? '99+' : '$unread'),
        child: const Icon(AppIcons.bell),
      ),
    );
  }
}
