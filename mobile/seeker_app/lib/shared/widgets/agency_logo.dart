import 'package:flutter/material.dart';

import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';

/// Agency logo in a rounded square; falls back to the first letter.
class AgencyLogo extends StatelessWidget {
  const AgencyLogo({super.key, this.url, required this.name, this.size = 40});
  final String? url;
  final String name;
  final double size;

  @override
  Widget build(BuildContext context) {
    final initial = Center(
      child: Text(
        name.isEmpty ? '' : name.characters.first,
        style: AppText.title.copyWith(color: Tokens.petrol),
      ),
    );
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: Tokens.petrol.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(Tokens.radiusM),
        border: Border.all(color: Tokens.line),
      ),
      clipBehavior: Clip.antiAlias,
      child: url == null || url!.isEmpty
          ? initial
          : Image.network(
              url!,
              fit: BoxFit.cover,
              errorBuilder: (_, _, _) => initial,
            ),
    );
  }
}
