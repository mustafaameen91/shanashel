import 'package:flutter/material.dart';

import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';

/// A rounded outline pill for a single spec (e.g. "3 غرف", "140 م²").
/// Used on the listing card spec row.
class SpecPill extends StatelessWidget {
  const SpecPill({super.key, required this.icon, required this.label});

  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: Tokens.sSm + 2,
        vertical: Tokens.sXs,
      ),
      decoration: BoxDecoration(
        color: Tokens.paper,
        borderRadius: BorderRadius.circular(Tokens.radiusFull),
        border: Border.all(color: Tokens.line),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 14, color: Tokens.slate),
          const SizedBox(width: Tokens.sXs),
          Text(label, style: AppText.caption.copyWith(color: Tokens.ink)),
        ],
      ),
    );
  }
}
