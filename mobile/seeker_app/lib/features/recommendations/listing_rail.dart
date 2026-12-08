import 'package:flutter/material.dart';

import '../../core/l10n/l10n.dart';
import '../../shared/models/listing.dart';
import '../../shared/widgets/listing_card.dart';
import '../../shared/widgets/section_header.dart';
import '../../shared/widgets/verification_seal.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';

/// A titled, horizontally-scrolling rail of compact listing cards. Used for
/// "similar properties" (detail) and "picked for you" (home). Renders nothing
/// when [listings] is empty.
class ListingRail extends StatelessWidget {
  const ListingRail({
    super.key,
    required this.title,
    required this.listings,
    required this.onOpen,
  });

  final String title;
  final List<Listing> listings;
  final void Function(Listing listing) onOpen;

  @override
  Widget build(BuildContext context) {
    if (listings.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(
            Tokens.sLg,
            Tokens.sLg,
            Tokens.sLg,
            Tokens.sSm,
          ),
          child: SectionHeader(title: title),
        ),
        SizedBox(
          height: 196,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: Tokens.sLg),
            itemCount: listings.length,
            separatorBuilder: (_, _) => const SizedBox(width: Tokens.sMd),
            itemBuilder: (context, i) => _MiniCard(
              listing: listings[i],
              onTap: () => onOpen(listings[i]),
            ),
          ),
        ),
      ],
    );
  }
}

class _MiniCard extends StatelessWidget {
  const _MiniCard({required this.listing, required this.onTap});
  final Listing listing;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return GestureDetector(
      onTap: onTap,
      child: SizedBox(
        width: 180,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(Tokens.radiusL),
              child: AspectRatio(
                aspectRatio: 16 / 10,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    ListingImage(url: listing.imageUrl),
                    if (listing.priceDropped || listing.isFeatured)
                      PositionedDirectional(
                        top: Tokens.sSm,
                        start: Tokens.sSm,
                        child: listing.priceDropped
                            ? CardBadge(
                                label: l.priceDropped,
                                icon: AppIcons.priceDrop,
                                iconColor: Tokens.gain,
                              )
                            : CardBadge(label: l.featuredBadge, featured: true),
                      ),
                    if (listing.isVerified)
                      const PositionedDirectional(
                        top: Tokens.sSm,
                        end: Tokens.sSm,
                        child: VerificationSeal(size: 22),
                      ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: Tokens.sSm),
            Text(
              compactPriceLabel(l, listing.priceAmount, listing.priceCurrency),
              style: AppText.price(),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
            const SizedBox(height: 2),
            Text(
              listing.titleAr,
              style: AppText.label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
            Row(
              children: [
                const Icon(AppIcons.location, size: 13, color: Tokens.slate),
                const SizedBox(width: 2),
                Expanded(
                  child: Text(
                    listing.districtAr,
                    style: AppText.caption,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
