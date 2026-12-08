import 'package:flutter/material.dart';

import '../../core/l10n/l10n.dart';
import '../../shared/models/listing.dart';
import '../../shared/widgets/price_text.dart';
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
          padding: const EdgeInsets.fromLTRB(Tokens.sLg, Tokens.sLg, Tokens.sLg, Tokens.sMd),
          child: Text(title, style: AppText.title),
        ),
        SizedBox(
          height: 230,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: Tokens.sLg),
            itemCount: listings.length,
            separatorBuilder: (_, _) => const SizedBox(width: Tokens.sMd),
            itemBuilder: (context, i) =>
                _MiniCard(listing: listings[i], onTap: () => onOpen(listings[i])),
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
        width: 210,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(Tokens.radiusM),
              child: AspectRatio(
                aspectRatio: 16 / 10,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    Image.network(
                      listing.imageUrl,
                      fit: BoxFit.cover,
                      loadingBuilder: (c, child, p) =>
                          p == null ? child : Container(color: Tokens.line),
                      errorBuilder: (c, _, _) => Container(
                        color: Tokens.petrol.withValues(alpha: 0.08),
                        alignment: Alignment.center,
                        child: const Icon(AppIcons.home, color: Tokens.petrol),
                      ),
                    ),
                    if (listing.priceDropped)
                      PositionedDirectional(
                        top: Tokens.sSm,
                        start: Tokens.sSm,
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: Tokens.petrol,
                            borderRadius: BorderRadius.circular(Tokens.radiusFull),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(AppIcons.priceDrop, size: 12, color: Colors.white),
                              const SizedBox(width: 3),
                              Text(
                                l.priceDropped,
                                style: AppText.caption.copyWith(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w700,
                                  fontSize: 10,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    if (listing.isVerified)
                      const PositionedDirectional(
                        top: Tokens.sSm,
                        end: Tokens.sSm,
                        child: VerificationSeal(size: 24),
                      ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: Tokens.sSm),
            PriceText(
              amount: listing.priceAmount,
              currency: listing.priceCurrency,
              style: AppText.bodyL.copyWith(
                color: Tokens.petrol,
                fontWeight: FontWeight.w800,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              listing.titleAr,
              style: AppText.body.copyWith(fontWeight: FontWeight.w600),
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
