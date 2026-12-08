import 'package:flutter/material.dart';

import '../../core/l10n/l10n.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';

/// The signature element (BUILD-DOC 3.4): a circular brass stamp with a subtle
/// rotation offset, referencing the physical stamps on Iraqi property documents
/// (الطابو).
///
/// HARD RULE #7: brass is used for verification ONLY. This widget is the single
/// place brass appears. A placeholder execution until a designer draws the real
/// seal (open question U2).
class VerificationSeal extends StatelessWidget {
  const VerificationSeal({super.key, this.size = 28, this.showLabel = false});

  /// Small (card corner) ~28, large (listing detail) ~64.
  final double size;
  final bool showLabel;

  @override
  Widget build(BuildContext context) {
    final seal = Transform.rotate(
      angle: -0.12, // subtle offset, like a hand-pressed stamp
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          color: Tokens.paper,
          shape: BoxShape.circle,
          border: Border.all(color: Tokens.brass, width: size < 36 ? 1.5 : 2),
        ),
        alignment: Alignment.center,
        child: Icon(
          AppIcons.verified,
          fill: 1,
          color: Tokens.brass,
          size: size * 0.62,
        ),
      ),
    );

    if (!showLabel) return seal;

    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        seal,
        const SizedBox(width: Tokens.sXs + 2),
        Text(
          context.l10n.verifiedLabel,
          // Brass text on white is ~3:1; the seal carries the brass, the
          // label stays ink for legibility.
          style: AppText.caption.copyWith(
            color: Tokens.ink,
            fontWeight: FontWeight.w600,
          ),
        ),
      ],
    );
  }
}
