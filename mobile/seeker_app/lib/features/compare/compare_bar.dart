import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/format/fmt.dart';
import '../../core/l10n/l10n.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import 'compare_controller.dart';
import 'compare_screen.dart';

/// Floating action bar shown above the feed while the compare tray has items.
/// Renders nothing when empty, so it never occupies space otherwise.
class CompareBar extends ConsumerWidget {
  const CompareBar({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final count = ref.watch(compareProvider).length;
    if (count == 0) return const SizedBox.shrink();

    return Padding(
      padding: const EdgeInsets.fromLTRB(Tokens.sLg, 0, Tokens.sLg, Tokens.sMd),
      child: Material(
        color: Tokens.petrol,
        borderRadius: BorderRadius.circular(Tokens.radiusFull),
        child: InkWell(
          borderRadius: BorderRadius.circular(Tokens.radiusFull),
          onTap: () => context.push(CompareScreen.path),
          child: Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: Tokens.sLg,
              vertical: Tokens.sMd,
            ),
            child: Row(
              children: [
                const Icon(AppIcons.compare, color: Colors.white, size: 22),
                const SizedBox(width: Tokens.sSm),
                Text(
                  l.compareBar(Fmt.number(count)),
                  style: AppText.bodyL.copyWith(
                    color: Colors.white,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const Spacer(),
                GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: () => ref.read(compareProvider.notifier).clear(),
                  child: Text(
                    l.compareClear,
                    style: AppText.body.copyWith(
                      color: Colors.white.withValues(alpha: 0.85),
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
