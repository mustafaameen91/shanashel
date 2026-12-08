import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/format/fmt.dart';
import '../../core/l10n/l10n.dart';
import '../../core/units/area_unit.dart';
import '../../core/units/unit_controller.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_shadows.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import '../models/listing.dart';
import 'glass.dart';
import 'price_text.dart';
import 'spec_pill.dart';
import 'verification_seal.dart';

/// The most important component in the product (BUILD-DOC 7.1).
/// The photo is a swipeable gallery (browse images without opening detail), and
/// the card carries Call + WhatsApp actions to contact the broker from the feed.
class ListingCard extends ConsumerWidget {
  const ListingCard({
    super.key,
    required this.listing,
    this.isFavourite = false,
    this.isComparing = false,
    this.onTap,
    this.onFavourite,
    this.onCompare,
    this.onCall,
    this.onWhatsapp,
  });

  final Listing listing;
  final bool isFavourite;
  final bool isComparing;
  final VoidCallback? onTap;
  final VoidCallback? onFavourite;
  final VoidCallback? onCompare;
  final VoidCallback? onCall;
  final VoidCallback? onWhatsapp;

  static const double _overlap = Tokens.s3xl;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final unit = ref.watch(unitProvider);
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _photo(l),
          Transform.translate(
            offset: const Offset(0, -_overlap),
            child: _infoCard(l, unit),
          ),
        ],
      ),
    );
  }

  Widget _photo(AppLocalizations l) {
    return ClipRRect(
      borderRadius: BorderRadius.circular(Tokens.radiusL),
      child: AspectRatio(
        aspectRatio: 4 / 3, // fixed ratio, never variable (BUILD-DOC 7.1)
        child: Stack(
          fit: StackFit.expand,
          children: [
            _CardGallery(images: listing.images),
            PositionedDirectional(
              top: Tokens.sMd,
              start: Tokens.sMd,
              child: _statusChip(l),
            ),
            PositionedDirectional(
              top: Tokens.sMd,
              end: Tokens.sMd,
              child: Column(
                children: [
                  _heart(),
                  if (onCompare != null) ...[
                    const SizedBox(height: Tokens.sSm),
                    _compareButton(),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _statusChip(AppLocalizations l) {
    final label = listing.purpose == Purpose.sale ? l.forSale : l.forRent;
    return GlassSurface(
      padding: const EdgeInsets.symmetric(
        horizontal: Tokens.sMd,
        vertical: Tokens.sXs,
      ),
      child: Text(
        label,
        style: AppText.caption.copyWith(
          color: Tokens.ink,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }

  Widget _heart() {
    return GestureDetector(
      onTap: onFavourite,
      behavior: HitTestBehavior.opaque,
      child: GlassSurface(
        circle: true,
        padding: const EdgeInsets.all(Tokens.sMd),
        child: Icon(
          AppIcons.favourite,
          fill: isFavourite ? 1 : 0,
          size: 20,
          color: isFavourite ? Tokens.flag : Tokens.ink,
        ),
      ),
    );
  }

  Widget _compareButton() {
    return GestureDetector(
      onTap: onCompare,
      behavior: HitTestBehavior.opaque,
      child: GlassSurface(
        circle: true,
        padding: const EdgeInsets.all(Tokens.sMd),
        child: Icon(
          AppIcons.compare,
          fill: isComparing ? 1 : 0,
          size: 20,
          color: isComparing ? Tokens.petrol : Tokens.ink,
        ),
      ),
    );
  }

  Widget _infoCard(AppLocalizations l, AreaUnit unit) {
    return Container(
      padding: const EdgeInsets.all(Tokens.sLg),
      decoration: BoxDecoration(
        color: Tokens.surface,
        borderRadius: BorderRadius.circular(Tokens.radiusM),
        boxShadow: AppShadows.card,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(
                radius: 18,
                backgroundColor: Tokens.petrol.withValues(alpha: 0.10),
                child: const Icon(
                  AppIcons.agency,
                  fill: 1,
                  size: 18,
                  color: Tokens.petrol,
                ),
              ),
              const SizedBox(width: Tokens.sMd),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      listing.titleAr,
                      style: AppText.title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    const SizedBox(height: 2),
                    Row(
                      children: [
                        const Icon(
                          AppIcons.location,
                          size: 14,
                          color: Tokens.slate,
                        ),
                        const SizedBox(width: Tokens.sXs),
                        Expanded(
                          child: Text(
                            '${listing.districtAr}، ${listing.cityAr}  ·  ${freshnessLabel(l, listing.postedDaysAgo)}',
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
              if (listing.isVerified) ...[
                const SizedBox(width: Tokens.sSm),
                const VerificationSeal(size: 28),
              ],
            ],
          ),
          const SizedBox(height: Tokens.sMd),
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Flexible(
                child: PriceText(
                  amount: listing.priceAmount,
                  currency: listing.priceCurrency,
                  style: AppText.displayS.copyWith(color: Tokens.petrol),
                ),
              ),
              if (listing.priceDropped && listing.previousPrice != null) ...[
                const SizedBox(width: Tokens.sSm),
                Padding(
                  padding: const EdgeInsets.only(bottom: 4),
                  child: PriceText(
                    amount: listing.previousPrice!,
                    currency: listing.priceCurrency,
                    style: AppText.caption.copyWith(
                      color: Tokens.slate,
                      decoration: TextDecoration.lineThrough,
                    ),
                  ),
                ),
              ],
            ],
          ),
          if (listing.priceDropped) ...[
            const SizedBox(height: Tokens.sSm),
            _PriceDropTag(label: l.priceDropped),
          ],
          const SizedBox(height: Tokens.sMd),
          Wrap(
            spacing: Tokens.sSm,
            runSpacing: Tokens.sSm,
            children: _specPills(l, unit),
          ),
          if (onCall != null || onWhatsapp != null) ...[
            const SizedBox(height: Tokens.sLg),
            Row(
              children: [
                if (onCall != null)
                  Expanded(
                    child: _ContactButton(
                      icon: AppIcons.call,
                      label: l.call,
                      color: Tokens.petrol,
                      onTap: onCall!,
                    ),
                  ),
                if (onCall != null && onWhatsapp != null)
                  const SizedBox(width: Tokens.sMd),
                if (onWhatsapp != null)
                  Expanded(
                    child: _ContactButton(
                      icon: AppIcons.whatsapp,
                      label: l.whatsapp,
                      color: Tokens.gain,
                      onTap: onWhatsapp!,
                    ),
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  List<Widget> _specPills(AppLocalizations l, AreaUnit unit) {
    return [
      if (listing.bedrooms > 0)
        SpecPill(
          icon: AppIcons.bed,
          label: l.bedroomsCount(Fmt.number(listing.bedrooms)),
        ),
      if (listing.bathrooms > 0)
        SpecPill(
          icon: AppIcons.bath,
          label: l.bathroomsCount(Fmt.number(listing.bathrooms)),
        ),
      SpecPill(
        icon: AppIcons.area,
        label: areaLabel(l, listing.areaSize, unit),
      ),
    ];
  }
}

/// Swipeable photo gallery for the card (browse from the feed). A tap bubbles up
/// to the card's onTap (open detail); horizontal swipe changes the photo.
class _CardGallery extends StatefulWidget {
  const _CardGallery({required this.images});
  final List<String> images;

  @override
  State<_CardGallery> createState() => _CardGalleryState();
}

class _CardGalleryState extends State<_CardGallery> {
  final PageController _controller = PageController();
  int _index = 0;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Stack(
      fit: StackFit.expand,
      children: [
        PageView.builder(
          controller: _controller,
          itemCount: widget.images.length,
          onPageChanged: (i) => setState(() => _index = i),
          itemBuilder: (context, i) => Image.network(
            widget.images[i],
            fit: BoxFit.cover,
            gaplessPlayback: true,
            loadingBuilder: (context, child, progress) =>
                progress == null ? child : Container(color: Tokens.line),
            errorBuilder: (context, _, _) => Container(
              color: Tokens.petrol.withValues(alpha: 0.08),
              alignment: Alignment.center,
              child: Icon(
                AppIcons.home,
                color: Tokens.petrol.withValues(alpha: 0.5),
                size: 44,
              ),
            ),
          ),
        ),
        if (widget.images.length > 1)
          PositionedDirectional(
            bottom: Tokens.sSm,
            start: 0,
            end: 0,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                for (var i = 0; i < widget.images.length; i++)
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 200),
                    margin: const EdgeInsets.symmetric(horizontal: 3),
                    width: i == _index ? 16 : 6,
                    height: 6,
                    decoration: BoxDecoration(
                      color: i == _index
                          ? Colors.white
                          : Colors.white.withValues(alpha: 0.6),
                      borderRadius: BorderRadius.circular(Tokens.radiusFull),
                    ),
                  ),
              ],
            ),
          ),
      ],
    );
  }
}

/// Small "price dropped" tag. Uses petrol (NOT brass — brass is verification
/// only, hard rule #7) with a downward-trend icon.
class _PriceDropTag extends StatelessWidget {
  const _PriceDropTag({required this.label});
  final String label;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: Tokens.sMd,
        vertical: Tokens.sXs,
      ),
      decoration: BoxDecoration(
        color: Tokens.petrol.withValues(alpha: 0.10),
        borderRadius: BorderRadius.circular(Tokens.radiusFull),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(AppIcons.priceDrop, size: 14, color: Tokens.petrol),
          const SizedBox(width: Tokens.sXs),
          Text(
            label,
            style: AppText.caption.copyWith(
              color: Tokens.petrol,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}

class _ContactButton extends StatelessWidget {
  const _ContactButton({
    required this.icon,
    required this.label,
    required this.color,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final Color color;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: color.withValues(alpha: 0.12),
      borderRadius: BorderRadius.circular(Tokens.radiusS),
      child: InkWell(
        borderRadius: BorderRadius.circular(Tokens.radiusS),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: Tokens.sMd),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 18, color: color),
              const SizedBox(width: Tokens.sSm),
              Text(
                label,
                style: AppText.body.copyWith(
                  color: color,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
