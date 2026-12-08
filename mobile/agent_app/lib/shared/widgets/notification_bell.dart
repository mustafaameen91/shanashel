import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../features/notifications/badges.dart';
import '../../features/notifications/notifications_screen.dart';
import '../../theme/app_icons.dart';
import 'sub_page_header.dart';

/// Header bell chip with the real unread count (polled /notifications/badges).
class NotificationBell extends ConsumerWidget {
  const NotificationBell({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final unread = ref.watch(badgesProvider.select((b) => b.unread));
    return HeaderAction(
      icon: AppIcons.bell,
      tooltip: unread > 0 ? 'الإشعارات ($unread غير مقروء)' : 'الإشعارات',
      badge: unread,
      onPressed: () => context.push(NotificationsScreen.path),
    );
  }
}
