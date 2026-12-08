import 'package:flutter/material.dart';

import '../../../../core/format/fmt.dart';
import '../../../../core/l10n/l10n.dart';
import '../../../../theme/app_icons.dart';
import '../../../../theme/app_shadows.dart';
import '../../../../theme/app_text.dart';
import '../../../../theme/tokens.g.dart';
import '../../domain/broker.dart';

class BrokerCard extends StatelessWidget {
  const BrokerCard({super.key, required this.broker, this.onTap});

  final Broker broker;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(Tokens.sLg),
        decoration: BoxDecoration(
          color: Tokens.surface,
          borderRadius: BorderRadius.circular(Tokens.radiusL),
          boxShadow: AppShadows.card,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                _avatar(),
                const SizedBox(width: Tokens.sMd),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Flexible(
                            child: Text(
                              broker.name,
                              style: AppText.label,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                          if (broker.isSuperAgent) ...[
                            const SizedBox(width: Tokens.sSm),
                            _superChip(l),
                          ],
                        ],
                      ),
                      const SizedBox(height: 2),
                      Text(
                        broker.agencyAr,
                        style: AppText.caption,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      // Hidden until the API carries real ratings (0 today).
                      if (broker.hasRating) ...[
                        const SizedBox(height: Tokens.sXs),
                        Row(
                          children: [
                            const Icon(
                              AppIcons.star,
                              fill: 1,
                              size: 15,
                              color: Tokens.amber,
                            ),
                            const SizedBox(width: Tokens.sXs),
                            Text(
                              '${Fmt.number(broker.rating)}  (${l.reviewsCount(Fmt.number(broker.reviews))})',
                              style: AppText.caption,
                            ),
                          ],
                        ),
                      ],
                    ],
                  ),
                ),
                const Icon(AppIcons.chevron, size: 18, color: Tokens.slate),
              ],
            ),
            const SizedBox(height: Tokens.sMd),
            Row(
              children: [
                Expanded(
                  child: _stat(
                    Fmt.number(broker.listings),
                    l.brokerListingsLabel,
                  ),
                ),
                const SizedBox(width: Tokens.sMd),
                Expanded(child: _stat(Fmt.number(broker.deals), l.agentDeals)),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _avatar() {
    return SizedBox(
      width: 48,
      height: 48,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          CircleAvatar(
            radius: 24,
            backgroundColor: Tokens.line,
            backgroundImage: broker.imageUrl.isEmpty
                ? null
                : NetworkImage(broker.imageUrl),
          ),
          if (broker.isSuperAgent)
            PositionedDirectional(
              bottom: -2,
              end: -2,
              child: Container(
                padding: const EdgeInsets.all(3),
                decoration: const BoxDecoration(
                  color: Tokens.petrol,
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  AppIcons.star,
                  fill: 1,
                  size: 12,
                  color: Colors.white,
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _superChip(AppLocalizations l) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Tokens.sSm, vertical: 2),
      decoration: BoxDecoration(
        color: Tokens.petrol.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(Tokens.radiusFull),
      ),
      child: Text(
        l.superAgent,
        style: AppText.micro.copyWith(
          color: Tokens.petrol,
          fontWeight: FontWeight.w700,
        ),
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
