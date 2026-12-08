import 'package:flutter/material.dart';

import '../../../../core/l10n/l10n.dart';
import '../../../../shared/models/listing.dart';
import '../../../../theme/app_icons.dart';
import '../../../../theme/app_shadows.dart';
import '../../../../theme/app_text.dart';
import '../../../../theme/tokens.g.dart';
import '../../domain/enquiry.dart';

/// A compact row card for one enquiry: thumbnail + listing summary + the
/// channel used and when.
class EnquiryCard extends StatelessWidget {
  const EnquiryCard({
    super.key,
    required this.listing,
    required this.enquiry,
    this.onTap,
  });

  final Listing listing;
  final Enquiry enquiry;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(Tokens.sMd),
        decoration: BoxDecoration(
          color: Tokens.surface,
          borderRadius: BorderRadius.circular(Tokens.radiusL),
          boxShadow: AppShadows.card,
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(Tokens.radiusM),
              child: Image.network(
                listing.imageUrl,
                width: 64,
                height: 64,
                fit: BoxFit.cover,
                loadingBuilder: (context, child, progress) => progress == null
                    ? child
                    : Container(width: 64, height: 64, color: Tokens.line),
                errorBuilder: (context, _, _) => Container(
                  width: 64,
                  height: 64,
                  color: Tokens.petrol.withValues(alpha: 0.08),
                  alignment: Alignment.center,
                  child: Icon(
                    AppIcons.home,
                    color: Tokens.petrol.withValues(alpha: 0.5),
                  ),
                ),
              ),
            ),
            const SizedBox(width: Tokens.sMd),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    listing.titleAr,
                    style: AppText.body.copyWith(fontWeight: FontWeight.w600),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 2),
                  Text(
                    '${listing.districtAr}، ${listing.cityAr}',
                    style: AppText.caption,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: Tokens.sSm),
                  Row(
                    children: [
                      _channelBadge(context.l10n),
                      const Spacer(),
                      const Icon(AppIcons.time, size: 13, color: Tokens.slate),
                      const SizedBox(width: Tokens.sXs),
                      Text(
                        freshnessLabel(context.l10n, enquiry.daysAgo),
                        style: AppText.caption,
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _channelBadge(AppLocalizations l) {
    final c = enquiry.channel;
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: Tokens.sSm,
        vertical: Tokens.sXs,
      ),
      decoration: BoxDecoration(
        color: c.color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(Tokens.radiusFull),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(c.icon, size: 14, color: c.color),
          const SizedBox(width: Tokens.sXs),
          Text(
            c.label(l),
            style: AppText.caption.copyWith(
              color: c.color,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }
}
