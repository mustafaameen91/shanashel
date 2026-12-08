import 'package:flutter/material.dart';

import '../../../../core/l10n/l10n.dart';
import '../../../../shared/widgets/glass.dart';
import '../../../../theme/app_icons.dart';
import '../../../../theme/app_text.dart';
import '../../../../theme/tokens.g.dart';

/// Home top bar: avatar + greeting + browsing city on the leading side,
/// notifications on the trailing side. Anonymous by default (no forced login —
/// BUILD-DOC 3.1), so no fake name is shown.
class GreetingBar extends StatelessWidget {
  const GreetingBar({super.key, this.onNotifications, this.unreadCount = 0});

  final VoidCallback? onNotifications;
  final int unreadCount;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Row(
      children: [
        CircleAvatar(
          radius: 20,
          backgroundColor: Tokens.petrol.withValues(alpha: 0.10),
          child: const Icon(AppIcons.user, size: 20, color: Tokens.petrol),
        ),
        const SizedBox(width: Tokens.sMd),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(l.greetingWelcome, style: AppText.title),
              Row(
                children: [
                  const Icon(AppIcons.location, size: 14, color: Tokens.slate),
                  const SizedBox(width: Tokens.sXs),
                  Text(l.cityBaghdad, style: AppText.caption),
                ],
              ),
            ],
          ),
        ),
        _IconCircle(
          icon: AppIcons.bell,
          onTap: onNotifications,
          badge: unreadCount,
        ),
      ],
    );
  }
}

class _IconCircle extends StatelessWidget {
  const _IconCircle({required this.icon, this.onTap, this.badge = 0});

  final IconData icon;
  final VoidCallback? onTap;
  final int badge;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          GlassSurface(
            circle: true,
            padding: const EdgeInsets.all(Tokens.sSm + 2),
            child: Icon(icon, size: 20, color: Tokens.ink),
          ),
          if (badge > 0)
            PositionedDirectional(
              top: -2,
              end: -2,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1),
                constraints: const BoxConstraints(minWidth: 18, minHeight: 18),
                decoration: BoxDecoration(
                  color: Tokens.flag,
                  shape: BoxShape.rectangle,
                  borderRadius: BorderRadius.circular(Tokens.radiusFull),
                  border: Border.all(color: Tokens.paper, width: 2),
                ),
                child: Center(
                  child: Text(
                    badge > 9 ? '9+' : '$badge',
                    style: AppText.micro.copyWith(
                      color: Colors.white,
                      fontWeight: FontWeight.w700,
                      height: 1,
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
