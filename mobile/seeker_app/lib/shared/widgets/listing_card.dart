import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/format/fmt.dart';
import '../../core/l10n/l10n.dart';
import '../../core/units/area_unit.dart';
import '../../core/units/unit_controller.dart';
import '../../theme/app_gradients.dart';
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
/// the card carries Call + WhatsApp actions to contact the agency from the feed.
/// Refined 2026-12: calmer type, tighter info panel, dashboard teal, plus the
/// marketplace badges (featured, price drop, photo count).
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

  static const double _overlap = Tokens.s2xl;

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
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _statusChip(l),
                  if (listing.isFeatured) ...[
                    const SizedBox(height: Tokens.sXs),
                    CardBadge(label: l.featuredBadge, featured: true),
                  ],
                ],
              ),
            ),
            // Sits above the overlapping info panel (which covers the bottom
            // _overlap px of the photo).
            PositionedDirectional(
              bottom: _overlap + Tokens.sSm,
              start: Tokens.sMd,
              end: Tokens.sMd,
              child: Row(
                children: [
                  if (listing.priceDropped)
                    CardBadge(
                      label: l.priceDropped,
                      icon: AppIcons.priceDrop,
                      iconColor: Tokens.gain,
                    ),
                  const Spacer(),
                  if (listing.photoCount > 1)
                    PhotoCountChip(count: listing.photoCount),
                ],
              ),
            ),
            PositionedDirectional(
              top: Tokens.sMd,
              end: Tokens.sMd,
              child: Column(
                children: [
                  _heart(),
                  if (onCompare != null) ...[
                    const SizedBox(height: Tokens.sXs + 2),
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

  Widget _statusChip(AppLocalizations l) =>
      CardBadge(label: listing.purpose == Purpose.sale ? l.forSale : l.forRent);

  Widget _heart() {
    return GestureDetector(
      onTap: onFavourite,
      behavior: HitTestBehavior.opaque,
      child: GlassSurface(
        circle: true,
        padding: const EdgeInsets.all(Tokens.sSm + 1),
        child: Icon(
          AppIcons.favourite,
          fill: isFavourite ? 1 : 0,
          size: 18,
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
        padding: const EdgeInsets.all(Tokens.sSm + 1),
        child: Icon(
          AppIcons.compare,
          fill: isComparing ? 1 : 0,
          size: 18,
          color: isComparing ? Tokens.petrol : Tokens.ink,
        ),
      ),
    );
  }

  Widget _infoCard(AppLocalizations l, AreaUnit unit) {
    return Container(
      padding: const EdgeInsets.fromLTRB(
        Tokens.sMd + 2,
        Tokens.sMd,
        Tokens.sMd + 2,
        Tokens.sMd + 2,
      ),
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
              CircleAvatar(
                radius: 16,
                backgroundColor: Tokens.petrol.withValues(alpha: 0.08),
                backgroundImage: (listing.agency?.logoUrl ?? '').isEmpty
                    ? null
                    : NetworkImage(listing.agency!.logoUrl!),
                child: (listing.agency?.logoUrl ?? '').isEmpty
                    ? const Icon(
                        AppIcons.agency,
                        fill: 1,
                        size: 16,
                        color: Tokens.petrol,
                      )
                    : null,
              ),
              const SizedBox(width: Tokens.sSm + 2),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      listing.titleAr,
                      style: AppText.label,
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
                const VerificationSeal(size: 24),
              ],
            ],
          ),
          const SizedBox(height: Tokens.sSm + 2),
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Flexible(
                child: PriceText(
                  amount: listing.priceAmount,
                  currency: listing.priceCurrency,
                  style: AppText.price(Tokens.fsBodyL),
                ),
              ),
              if (listing.priceDropped && listing.previousPrice != null) ...[
                const SizedBox(width: Tokens.sSm),
                Padding(
                  padding: const EdgeInsets.only(bottom: 2),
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
          const SizedBox(height: Tokens.sSm + 2),
          Wrap(
            spacing: Tokens.sSm,
            runSpacing: Tokens.sSm,
            children: _specPills(l, unit),
          ),
          if (onCall != null || onWhatsapp != null) ...[
            const SizedBox(height: Tokens.sMd),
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
                  const SizedBox(width: Tokens.sSm),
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
    if (widget.images.isEmpty) return const ListingImage(url: '');
    return Stack(
      fit: StackFit.expand,
      children: [
        PageView.builder(
          controller: _controller,
          itemCount: widget.images.length,
          onPageChanged: (i) => setState(() => _index = i),
          itemBuilder: (context, i) => ListingImage(url: widget.images[i]),
        ),
        if (widget.images.length > 1)
          PositionedDirectional(
            bottom: ListingCard._overlap + Tokens.sXs,
            start: 0,
            end: 0,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                for (var i = 0; i < widget.images.length; i++)
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 200),
                    margin: const EdgeInsets.symmetric(horizontal: 3),
                    width: i == _index ? 14 : 5,
                    height: 5,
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

/// Small pill on a listing photo (purpose, featured, price drop). Featured uses
/// the brand gradient; never brass (brass = verification only, hard rule #7).
class CardBadge extends StatelessWidget {
  const CardBadge({
    super.key,
    required this.label,
    this.featured = false,
    this.icon,
    this.iconColor,
  });

  final String label;
  final bool featured;
  final IconData? icon;
  final Color? iconColor;

  @override
  Widget build(BuildContext context) {
    final text = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (icon != null) ...[
          Icon(icon, size: 14, color: iconColor ?? Tokens.ink),
          const SizedBox(width: 3),
        ],
        Text(
          label,
          style: AppText.caption.copyWith(
            color: featured ? Colors.white : Tokens.ink,
            fontWeight: FontWeight.w600,
            height: 1.3,
          ),
        ),
      ],
    );
    const pad = EdgeInsets.symmetric(horizontal: Tokens.sSm, vertical: 2);
    if (featured) {
      return Container(
        padding: pad,
        decoration: BoxDecoration(
          gradient: AppGradients.primary,
          borderRadius: BorderRadius.circular(Tokens.radiusFull),
        ),
        child: text,
      );
    }
    return GlassSurface(padding: pad, child: text);
  }
}

/// "📷 6" chip on the photo, dark scrim so it reads on any image.
class PhotoCountChip extends StatelessWidget {
  const PhotoCountChip({super.key, required this.count});
  final int count;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Tokens.sSm, vertical: 2),
      decoration: BoxDecoration(
        color: Tokens.ink.withValues(alpha: 0.55),
        borderRadius: BorderRadius.circular(Tokens.radiusFull),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(AppIcons.camera, size: 13, color: Colors.white),
          const SizedBox(width: 3),
          Text(
            Fmt.number(count),
            style: AppText.caption.copyWith(color: Colors.white, height: 1.3),
          ),
        ],
      ),
    );
  }
}

/// A listing photo with a skeleton while loading and a calm fallback on error.
class ListingImage extends StatelessWidget {
  const ListingImage({super.key, required this.url});
  final String url;

  @override
  Widget build(BuildContext context) {
    final fallback = Container(
      color: Tokens.petrol.withValues(alpha: 0.08),
      alignment: Alignment.center,
      child: Icon(
        AppIcons.home,
        color: Tokens.petrol.withValues(alpha: 0.5),
        size: 32,
      ),
    );
    if (url.isEmpty) return fallback;
    return Image.network(
      url,
      fit: BoxFit.cover,
      gaplessPlayback: true,
      loadingBuilder: (context, child, progress) =>
          progress == null ? child : Container(color: Tokens.line),
      errorBuilder: (context, _, _) => fallback,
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
      color: color.withValues(alpha: 0.10),
      borderRadius: BorderRadius.circular(Tokens.radiusM),
      child: InkWell(
        borderRadius: BorderRadius.circular(Tokens.radiusM),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: Tokens.sSm + 1),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 17, color: color),
              const SizedBox(width: Tokens.sXs + 2),
              Text(label, style: AppText.label.copyWith(color: color)),
            ],
          ),
        ),
      ),
    );
  }
}
