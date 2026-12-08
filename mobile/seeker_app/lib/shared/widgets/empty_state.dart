import 'package:flutter/material.dart';

import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';

/// Every empty state offers an action, never just an illustration
/// (BUILD-DOC 7.4). Reused across favourites, enquiries, no-results, errors.
class EmptyState extends StatelessWidget {
  const EmptyState({
    super.key,
    required this.icon,
    required this.title,
    this.message,
    this.actionLabel,
    this.onAction,
  });

  final IconData icon;
  final String title;
  final String? message;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(Tokens.s3xl),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 56, color: Tokens.slate),
            const SizedBox(height: Tokens.sLg),
            Text(title, style: AppText.title, textAlign: TextAlign.center),
            if (message != null) ...[
              const SizedBox(height: Tokens.sSm),
              Text(
                message!,
                style: AppText.body.copyWith(color: Tokens.slate),
                textAlign: TextAlign.center,
              ),
            ],
            if (actionLabel != null && onAction != null) ...[
              const SizedBox(height: Tokens.s2xl),
              FilledButton(onPressed: onAction, child: Text(actionLabel!)),
            ],
          ],
        ),
      ),
    );
  }
}
