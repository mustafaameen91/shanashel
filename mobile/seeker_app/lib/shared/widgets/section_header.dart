import 'package:flutter/material.dart';

import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';

/// Section title with an optional trailing action, e.g. "أهم العقارات" + "عرض الكل".
class SectionHeader extends StatelessWidget {
  const SectionHeader({
    super.key,
    required this.title,
    this.actionLabel,
    this.onAction,
    this.trailing,
  });

  final String title;
  final String? actionLabel;
  final VoidCallback? onAction;

  /// Quiet count/meta next to the title, e.g. the number of results.
  final String? trailing;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Flexible(child: Text(title, style: AppText.title)),
        if (trailing != null) ...[
          const SizedBox(width: Tokens.sSm),
          Text(trailing!, style: AppText.caption),
        ],
        const Spacer(),
        // No action without a handler: a label that does nothing is a fake control.
        if (actionLabel != null && onAction != null)
          GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: onAction,
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: Tokens.sXs),
              child: Text(
                actionLabel!,
                style: AppText.caption.copyWith(
                  color: Tokens.petrol,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ),
      ],
    );
  }
}
