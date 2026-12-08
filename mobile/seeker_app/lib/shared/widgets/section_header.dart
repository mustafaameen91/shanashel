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
  });

  final String title;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(child: Text(title, style: AppText.title)),
        if (actionLabel != null)
          GestureDetector(
            onTap: onAction,
            child: Text(
              actionLabel!,
              style: AppText.body.copyWith(
                color: Tokens.petrol,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
      ],
    );
  }
}
