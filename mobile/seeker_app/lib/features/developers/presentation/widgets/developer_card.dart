import 'package:flutter/material.dart';

import '../../../../core/format/fmt.dart';
import '../../../../core/l10n/l10n.dart';
import '../../../../theme/app_icons.dart';
import '../../../../theme/app_text.dart';
import '../../../../theme/tokens.g.dart';
import '../../domain/developer.dart';

/// Elegant developer card: a project cover with the logo + name overlaid on a
/// scrim, and a stats strip (projects / available units) below.
class DeveloperCard extends StatelessWidget {
  const DeveloperCard({super.key, required this.developer, this.onTap});

  final Developer developer;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Container(
        decoration: BoxDecoration(
          color: Tokens.surface,
          borderRadius: BorderRadius.circular(Tokens.radiusL),
          border: Border.all(color: Tokens.line),
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _cover(l),
            Padding(
              padding: const EdgeInsets.all(Tokens.sLg),
              child: Row(
                children: [
                  Expanded(
                    child: _stat(
                      Fmt.number(developer.projects),
                      l.developerProjectsLabel,
                    ),
                  ),
                  const SizedBox(width: Tokens.sMd),
                  Expanded(
                    child: _stat(
                      Fmt.number(developer.units),
                      l.developerUnitsLabel,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _cover(AppLocalizations l) {
    return SizedBox(
      height: 156,
      width: double.infinity,
      child: Stack(
        fit: StackFit.expand,
        children: [
          Image.network(
            developer.coverUrl,
            fit: BoxFit.cover,
            errorBuilder: (_, _, _) => Container(color: Tokens.line),
          ),
          const DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [Colors.transparent, Colors.black87],
                stops: [0.45, 1],
              ),
            ),
          ),
          if (developer.isVerified)
            PositionedDirectional(
              top: Tokens.sMd,
              end: Tokens.sMd,
              child: _verifiedPill(l),
            ),
          PositionedDirectional(
            start: Tokens.sLg,
            end: Tokens.sLg,
            bottom: Tokens.sMd,
            child: Row(
              children: [
                Container(
                  width: 48,
                  height: 48,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: Tokens.surface,
                    border: Border.all(color: Colors.white, width: 2),
                    image: DecorationImage(
                      image: NetworkImage(developer.logoUrl),
                      fit: BoxFit.cover,
                    ),
                  ),
                ),
                const SizedBox(width: Tokens.sMd),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        developer.name,
                        style: AppText.title.copyWith(color: Colors.white),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 2),
                      Text(
                        developer.taglineAr,
                        style: AppText.caption.copyWith(
                          color: Colors.white.withValues(alpha: 0.85),
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _verifiedPill(AppLocalizations l) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Tokens.sSm, vertical: 4),
      decoration: BoxDecoration(
        color: Tokens.petrol,
        borderRadius: BorderRadius.circular(Tokens.radiusFull),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(AppIcons.verified, fill: 1, size: 13, color: Colors.white),
          const SizedBox(width: 4),
          Text(
            l.developerVerified,
            style: AppText.micro.copyWith(
              color: Colors.white,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }

  Widget _stat(String value, String label) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: Tokens.sMd),
      decoration: BoxDecoration(
        color: Tokens.paper,
        borderRadius: BorderRadius.circular(Tokens.radiusS),
      ),
      child: Column(
        children: [
          Text(
            value,
            style: AppText.body.copyWith(fontWeight: FontWeight.w700),
          ),
          Text(label, style: AppText.caption),
        ],
      ),
    );
  }
}
