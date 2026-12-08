import 'package:flutter/material.dart';

import '../../../../core/l10n/l10n.dart';
import '../../../../theme/app_text.dart';
import '../../../../theme/tokens.g.dart';
import '../../domain/app_notification.dart';

/// One inbox row. Unread rows carry a tinted background and a dot.
class NotificationTile extends StatelessWidget {
  const NotificationTile({super.key, required this.notification, this.onTap});

  final AppNotification notification;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final unread = !notification.read;
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(Tokens.sMd),
        decoration: BoxDecoration(
          color: unread
              ? Tokens.petrol.withValues(alpha: 0.06)
              : Tokens.surface,
          borderRadius: BorderRadius.circular(Tokens.radiusM),
          border: Border.all(color: Tokens.line),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            CircleAvatar(
              radius: 22,
              backgroundColor: notification.kind.color.withValues(alpha: 0.12),
              child: Icon(
                notification.kind.icon,
                size: 22,
                color: notification.kind.color,
              ),
            ),
            const SizedBox(width: Tokens.sMd),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    notification.title,
                    style: AppText.body.copyWith(
                      fontWeight: unread ? FontWeight.w700 : FontWeight.w600,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 2),
                  Text(
                    notification.body,
                    style: AppText.caption,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: Tokens.sXs),
                  Text(
                    freshnessLabel(l, notification.daysAgo),
                    style: AppText.micro.copyWith(color: Tokens.slate),
                  ),
                ],
              ),
            ),
            if (unread) ...[
              const SizedBox(width: Tokens.sSm),
              Container(
                width: 9,
                height: 9,
                margin: const EdgeInsets.only(top: 6),
                decoration: const BoxDecoration(
                  color: Tokens.petrol,
                  shape: BoxShape.circle,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
