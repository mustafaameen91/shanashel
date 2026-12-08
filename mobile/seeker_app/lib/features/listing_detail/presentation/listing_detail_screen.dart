import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:scrollable_positioned_list/scrollable_positioned_list.dart';

import '../../../core/contact.dart';
import '../../../core/format/fmt.dart';
import '../../../core/l10n/l10n.dart';
import '../../../core/network/api_client.dart';
import '../../../core/units/unit_controller.dart';
import '../../../shared/models/listing.dart';
import '../../../shared/widgets/gallery_viewer.dart';
import '../../../shared/widgets/glass.dart';
import '../../../shared/widgets/price_text.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_shadows.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../../enquiries/controller/enquiries_controller.dart';
import '../../enquiries/domain/enquiry.dart';
import '../../compare/compare_controller.dart';
import '../../recommendations/listing_rail.dart';
import '../../recommendations/recommendations.dart';
import '../../saved/controller/favourites_controller.dart';
import '../../search/data/mock_listings.dart';
import '../../support/presentation/report_sheet.dart';
import '../../viewings/presentation/book_viewing_sheet.dart';
import '../data/detail_mock.dart';

/// Property details page (BUILD-DOC 7.2). Sticky tab bar that scroll-spies to
/// sections (tap a tab → scrolls to it; scrolling updates the active tab).
/// Mock data for now.
class ListingDetailScreen extends ConsumerStatefulWidget {
  const ListingDetailScreen({super.key, required this.listingId, this.listing});

  final String listingId;
  final Listing? listing;

  static const String path = '/listing';

  @override
  ConsumerState<ListingDetailScreen> createState() =>
      _ListingDetailScreenState();
}

class _ListingDetailScreenState extends ConsumerState<ListingDetailScreen> {
  final ItemScrollController _scroll = ItemScrollController();
  final ItemPositionsListener _positions = ItemPositionsListener.create();
  final ScrollController _tabsScroll = ScrollController();

  static const int _kTabCount = 8;
  final _tabKeys = List.generate(_kTabCount, (_) => GlobalKey());

  List<String> _tabLabels(AppLocalizations l) => [
    l.tabGallery,
    l.tabDescription,
    l.tabAmenities,
    l.tabPrices,
    l.tabDetails,
    l.tabRegulatory,
    l.tabAgent,
    l.tabLocation,
  ];

  int _active = 0;
  bool _programmatic = false;

  @override
  void initState() {
    super.initState();
    _positions.itemPositions.addListener(_syncActiveTab);
    // Record a view for analytics (Task 18) — best-effort, fire-and-forget.
    Future.microtask(() {
      ref
          .read(apiClientProvider)
          .postData('/listings/${widget.listingId}/view', const {})
          .catchError((_) {});
    });
  }

  @override
  void dispose() {
    _positions.itemPositions.removeListener(_syncActiveTab);
    _tabsScroll.dispose();
    super.dispose();
  }

  void _syncActiveTab() {
    if (_programmatic) return;
    final visible = _positions.itemPositions.value
        .where((p) => p.itemTrailingEdge > 0)
        .toList();
    if (visible.isEmpty) return;
    visible.sort((a, b) => a.index.compareTo(b.index));
    final top = visible.first.index;
    if (top != _active) {
      setState(() => _active = top);
      _ensureTabVisible(top);
    }
  }

  Future<void> _goto(int i) async {
    _programmatic = true;
    setState(() => _active = i);
    _ensureTabVisible(i);
    await _scroll.scrollTo(
      index: i,
      duration: const Duration(milliseconds: 400),
      curve: Curves.easeInOut,
    );
    _programmatic = false;
  }

  void _ensureTabVisible(int i) {
    final ctx = _tabKeys[i].currentContext;
    if (ctx != null) {
      Scrollable.ensureVisible(
        ctx,
        duration: const Duration(milliseconds: 250),
        alignment: 0.5,
        curve: Curves.easeInOut,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = widget.listing ?? findMockListing(widget.listingId);
    if (l == null) {
      return Scaffold(
        backgroundColor: Colors.transparent,
        appBar: AppBar(backgroundColor: Colors.transparent),
        body: Center(child: Text(context.l10n.propertyNotFound)),
      );
    }

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            _actionRow(l),
            _tabBar(),
            Expanded(
              child: ScrollablePositionedList.builder(
                itemScrollController: _scroll,
                itemPositionsListener: _positions,
                padding: const EdgeInsets.only(bottom: Tokens.s2xl),
                itemCount: _kTabCount,
                itemBuilder: (context, i) => _section(i, l),
              ),
            ),
          ],
        ),
      ),
      bottomNavigationBar: _AgentBar(listingId: l.id),
    );
  }

  Widget _actionRow(Listing l) {
    final isFav = ref.watch(favouritesProvider).contains(l.id);
    final isComparing =
        ref.watch(compareProvider).any((e) => e.id == l.id);
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        Tokens.sLg,
        Tokens.sSm,
        Tokens.sLg,
        Tokens.sSm,
      ),
      child: Row(
        children: [
          _circle(AppIcons.back, onTap: () => Navigator.of(context).maybePop()),
          const Spacer(),
          _circle(
            AppIcons.flag,
            onTap: () => showReportSheet(context, ref, l.id),
          ),
          const SizedBox(width: Tokens.sSm),
          _circle(AppIcons.share, onTap: () {}),
          const SizedBox(width: Tokens.sSm),
          _circle(
            AppIcons.compare,
            fill: isComparing ? 1 : 0,
            color: isComparing ? Tokens.petrol : Tokens.ink,
            onTap: () {
              final ok = ref.read(compareProvider.notifier).toggle(l);
              if (!ok) {
                ScaffoldMessenger.of(context)
                  ..hideCurrentSnackBar()
                  ..showSnackBar(
                    SnackBar(content: Text(context.l10n.compareFull)),
                  );
              }
            },
          ),
          const SizedBox(width: Tokens.sSm),
          _circle(
            AppIcons.favourite,
            fill: isFav ? 1 : 0,
            color: isFav ? Tokens.flag : Tokens.ink,
            onTap: () => ref.read(favouritesProvider.notifier).toggle(l.id),
          ),
        ],
      ),
    );
  }

  Widget _circle(
    IconData icon, {
    double fill = 0,
    Color color = Tokens.ink,
    VoidCallback? onTap,
  }) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: GlassSurface(
        circle: true,
        padding: const EdgeInsets.all(Tokens.sMd),
        child: Icon(icon, fill: fill, size: 20, color: color),
      ),
    );
  }

  Widget _tabBar() {
    final labels = _tabLabels(context.l10n);
    return Container(
      decoration: const BoxDecoration(
        border: Border(bottom: BorderSide(color: Tokens.line)),
      ),
      child: SingleChildScrollView(
        controller: _tabsScroll,
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: Tokens.sSm),
        child: Row(
          children: [
            for (var i = 0; i < _kTabCount; i++)
              _TabChip(
                key: _tabKeys[i],
                title: labels[i],
                active: i == _active,
                onTap: () => _goto(i),
              ),
          ],
        ),
      ),
    );
  }

  Widget _section(int i, Listing l) {
    final loc = context.l10n;
    switch (i) {
      case 0:
        return _GallerySection(listing: l);
      case 1:
        return _Shell(
          title: loc.descriptionTitle,
          child: _Description(text: l.descriptionAr),
        );
      case 2:
        return const _AmenitiesSection();
      case 3:
        return _Shell(title: loc.pricesTitle, child: const _MarketCard());
      case 4:
        return _Shell(
          title: loc.detailsTitle,
          child: _DetailsTable(listing: l),
        );
      case 5:
        return _Shell(
          title: loc.regulatoryTitle,
          child: _RegulatoryTable(listing: l),
        );
      case 6:
        return _Shell(title: loc.agentTitle, child: const _AgentCard());
      case 7:
        return Column(
          children: [
            _Shell(title: loc.tabLocation, child: _LocationCard(listing: l)),
            _Similar(listingId: l.id),
          ],
        );
      default:
        return const SizedBox.shrink();
    }
  }
}

/// "عقارات مشابهة" rail at the bottom of the detail. Hidden when there are none.
class _Similar extends ConsumerWidget {
  const _Similar({required this.listingId});
  final String listingId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final similar = ref.watch(similarProvider(listingId)).asData?.value ?? const [];
    if (similar.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: Tokens.sLg),
      child: ListingRail(
        title: context.l10n.similarTitle,
        listings: similar,
        onOpen: (listing) => context.push(
          '${ListingDetailScreen.path}/${listing.id}',
          extra: listing,
        ),
      ),
    );
  }
}

class _TabChip extends StatelessWidget {
  const _TabChip({
    super.key,
    required this.title,
    required this.active,
    required this.onTap,
  });

  final String title;
  final bool active;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(
          horizontal: Tokens.sMd,
          vertical: Tokens.sMd,
        ),
        decoration: BoxDecoration(
          border: Border(
            bottom: BorderSide(
              color: active ? Tokens.petrol : Colors.transparent,
              width: 2.5,
            ),
          ),
        ),
        child: Text(
          title,
          style: AppText.body.copyWith(
            color: active ? Tokens.petrol : Tokens.slate,
            fontWeight: active ? FontWeight.w700 : FontWeight.w500,
          ),
        ),
      ),
    );
  }
}

/// A titled section block on a surface panel.
class _Shell extends StatelessWidget {
  const _Shell({this.title, required this.child});
  final String? title;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.fromLTRB(Tokens.sLg, Tokens.sMd, Tokens.sLg, 0),
      padding: const EdgeInsets.all(Tokens.sLg),
      decoration: BoxDecoration(
        color: Tokens.surface,
        borderRadius: BorderRadius.circular(Tokens.radiusM),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (title != null) ...[
            Text(title!, style: AppText.title),
            const SizedBox(height: Tokens.sLg),
          ],
          child,
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Section 0 — Gallery + price + key stats
// ---------------------------------------------------------------------------
class _GallerySection extends StatelessWidget {
  const _GallerySection({required this.listing});
  final Listing listing;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(height: 300, child: _HeroGallery(images: listing.images)),
        Padding(
          padding: const EdgeInsets.all(Tokens.sLg),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                listing.titleAr,
                style: AppText.displayS,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
              const SizedBox(height: Tokens.sMd),
              const _StatusPill(),
              const SizedBox(height: Tokens.sMd),
              PriceText(
                amount: listing.priceAmount,
                currency: listing.priceCurrency,
                style: AppText.displayL.copyWith(color: Tokens.petrol),
              ),
              const SizedBox(height: Tokens.sSm),
              Row(
                children: [
                  const Icon(AppIcons.location, size: 16, color: Tokens.slate),
                  const SizedBox(width: Tokens.sXs),
                  Expanded(
                    child: Text(
                      '${listing.districtAr}، ${listing.cityAr}',
                      style: AppText.body.copyWith(color: Tokens.slate),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: Tokens.sLg),
              _KeyStats(listing: listing),
            ],
          ),
        ),
      ],
    );
  }
}

class _KeyStats extends ConsumerWidget {
  const _KeyStats({required this.listing});
  final Listing listing;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final unit = ref.watch(unitProvider);
    final label = listing.priceCurrency == 'USD'
        ? l.currencyUsd
        : l.currencyIqd;
    final perM2 = listing.areaSize == 0
        ? 0
        : (listing.priceAmount / listing.areaSize).round();
    final stats = <Widget>[
      _stat(AppIcons.area, areaLabel(l, listing.areaSize, unit), l.statArea),
      if (listing.bedrooms > 0)
        _stat(AppIcons.bed, Fmt.number(listing.bedrooms), l.statRooms),
      if (listing.bathrooms > 0)
        _stat(AppIcons.bath, Fmt.number(listing.bathrooms), l.statBaths),
      _stat(
        AppIcons.priceTag,
        '${perAreaPrice(perM2, unit)} $label',
        perAreaLabel(l, unit),
      ),
    ];
    return Container(
      padding: const EdgeInsets.symmetric(vertical: Tokens.sMd),
      decoration: BoxDecoration(
        color: Tokens.paper,
        borderRadius: BorderRadius.circular(Tokens.radiusM),
      ),
      child: Row(
        children: [
          for (var i = 0; i < stats.length; i++) ...[
            Expanded(child: stats[i]),
            if (i != stats.length - 1)
              const SizedBox(
                height: 40,
                child: VerticalDivider(width: 1, color: Tokens.line),
              ),
          ],
        ],
      ),
    );
  }

  Widget _stat(IconData icon, String value, String label) {
    return Column(
      children: [
        Icon(icon, size: 20, color: Tokens.petrol),
        const SizedBox(height: Tokens.sXs),
        Text(
          value,
          style: AppText.body.copyWith(fontWeight: FontWeight.w700),
          maxLines: 1,
        ),
        Text(label, style: AppText.caption),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// Section 2 — Amenities
// ---------------------------------------------------------------------------
class _AmenitiesSection extends StatelessWidget {
  const _AmenitiesSection();

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final items = DetailMock.amenities(l);
    final shown = items.take(6).toList();
    return _Shell(
      title: l.amenitiesTitle,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          LayoutBuilder(
            builder: (context, c) {
              const spacing = Tokens.sMd;
              final w = (c.maxWidth - spacing) / 2;
              return Wrap(
                spacing: spacing,
                runSpacing: Tokens.sLg,
                children: [
                  for (final a in shown)
                    SizedBox(
                      width: w,
                      child: Row(
                        children: [
                          Icon(a.icon, size: 20, color: Tokens.petrol),
                          const SizedBox(width: Tokens.sSm),
                          Expanded(
                            child: Text(
                              a.label,
                              style: AppText.body,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                    ),
                ],
              );
            },
          ),
          const SizedBox(height: Tokens.sLg),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton(
              onPressed: () {},
              style: OutlinedButton.styleFrom(
                foregroundColor: Tokens.petrol,
                side: const BorderSide(color: Tokens.petrol),
                minimumSize: const Size.fromHeight(48),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(Tokens.radiusS),
                ),
              ),
              child: Text(l.showAllAmenities(Fmt.number(items.length))),
            ),
          ),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Section 3 — Market (placeholder)
// ---------------------------------------------------------------------------
class _MarketCard extends StatelessWidget {
  const _MarketCard();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(vertical: Tokens.s3xl),
      decoration: BoxDecoration(
        color: Tokens.paper,
        borderRadius: BorderRadius.circular(Tokens.radiusM),
      ),
      child: Column(
        children: [
          const Icon(Icons.show_chart, size: 40, color: Tokens.slate),
          const SizedBox(height: Tokens.sSm),
          Text(
            context.l10n.pricesSoon,
            style: AppText.body.copyWith(color: Tokens.slate),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Section 4 — Property details table
// ---------------------------------------------------------------------------
class _DetailsTable extends ConsumerWidget {
  const _DetailsTable({required this.listing});
  final Listing listing;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final unit = ref.watch(unitProvider);
    final label = listing.priceCurrency == 'USD'
        ? l.currencyUsd
        : l.currencyIqd;
    final perM2 = listing.areaSize == 0
        ? 0
        : (listing.priceAmount / listing.areaSize).round();
    return Column(
      children: [
        _InfoRow(
          icon: AppIcons.propertyType,
          label: l.fieldType,
          value: listing.propertyTypeAr,
        ),
        if (listing.bedrooms > 0)
          _InfoRow(
            icon: AppIcons.bed,
            label: l.fieldBedrooms,
            value: Fmt.number(listing.bedrooms),
          ),
        if (listing.bathrooms > 0)
          _InfoRow(
            icon: AppIcons.bath,
            label: l.fieldBathrooms,
            value: Fmt.number(listing.bathrooms),
          ),
        _InfoRow(
          icon: AppIcons.priceTag,
          label: pricePerAreaField(l, unit),
          value: '${perAreaPrice(perM2, unit)} $label',
        ),
        _InfoRow(
          icon: AppIcons.area,
          label: l.fieldArea,
          value: areaLabel(l, listing.areaSize, unit),
        ),
        _InfoRow(
          icon: AppIcons.furnishing,
          label: l.fieldFurnishing,
          value: l.furnished,
        ),
        _InfoRow(
          icon: AppIcons.calendar,
          label: l.fieldAvailableFrom,
          value: l.now,
          last: true,
        ),
      ],
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({
    required this.icon,
    required this.label,
    required this.value,
    this.last = false,
  });

  final IconData icon;
  final String label;
  final String value;
  final bool last;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(vertical: Tokens.sMd),
          child: Row(
            children: [
              Icon(icon, size: 20, color: Tokens.petrol),
              const SizedBox(width: Tokens.sSm),
              Expanded(
                child: Text(
                  label,
                  style: AppText.body.copyWith(fontWeight: FontWeight.w600),
                ),
              ),
              Text(value, style: AppText.body.copyWith(color: Tokens.slate)),
            ],
          ),
        ),
        if (!last) const Divider(height: 1),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// Section 5 — Regulatory
// ---------------------------------------------------------------------------
class _RegulatoryTable extends StatelessWidget {
  const _RegulatoryTable({required this.listing});
  final Listing listing;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Column(
      children: [
        _kv(l.fieldReference, Fmt.iso(listing.referenceCode)),
        const Divider(height: 1),
        _kv(l.fieldPublished, DetailMock.published),
        const Divider(height: 1),
        _kv(l.fieldPermit, Fmt.iso(DetailMock.permit)),
        const Divider(height: 1),
        _kv(l.fieldAgentLicense, Fmt.iso(DetailMock.license)),
      ],
    );
  }

  Widget _kv(String k, String v) => Padding(
    padding: const EdgeInsets.symmetric(vertical: Tokens.sMd),
    child: Row(
      children: [
        Expanded(
          child: Text(
            k,
            style: AppText.body.copyWith(fontWeight: FontWeight.w600),
          ),
        ),
        Text(v, style: AppText.body.copyWith(color: Tokens.slate)),
      ],
    ),
  );
}

// ---------------------------------------------------------------------------
// Section 6 — Agent card
// ---------------------------------------------------------------------------
class _AgentCard extends StatelessWidget {
  const _AgentCard();

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Column(
      children: [
        Row(
          children: [
            CircleAvatar(
              radius: 32,
              backgroundColor: Tokens.line,
              backgroundImage: const NetworkImage(DetailMock.agentImage),
            ),
            const SizedBox(width: Tokens.sLg),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(DetailMock.agentName, style: AppText.title, maxLines: 1),
                  const SizedBox(height: 2),
                  Row(
                    children: [
                      const Icon(
                        AppIcons.star,
                        fill: 1,
                        size: 16,
                        color: Tokens.brass,
                      ),
                      const SizedBox(width: Tokens.sXs),
                      Text(
                        '${DetailMock.agentRating}  (${l.reviewsCount(Fmt.number(DetailMock.agentReviews))})',
                        style: AppText.caption,
                      ),
                    ],
                  ),
                  const SizedBox(height: 2),
                  Text(
                    l.agentResponse,
                    style: AppText.caption.copyWith(color: Tokens.gain),
                  ),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: Tokens.sLg),
        Row(
          children: [
            Expanded(
              child: _miniStat(Fmt.number(DetailMock.agentDeals), l.agentDeals),
            ),
            const SizedBox(width: Tokens.sMd),
            Expanded(child: _miniStat(l.agentLanguagesValue, l.agentLanguages)),
          ],
        ),
      ],
    );
  }

  Widget _miniStat(String value, String label) => Container(
    padding: const EdgeInsets.all(Tokens.sMd),
    decoration: BoxDecoration(
      color: Tokens.paper,
      borderRadius: BorderRadius.circular(Tokens.radiusS),
    ),
    child: Column(
      children: [
        Text(
          value,
          style: AppText.body.copyWith(fontWeight: FontWeight.w700),
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        Text(label, style: AppText.caption),
      ],
    ),
  );
}

// ---------------------------------------------------------------------------
// Section 7 — Location (placeholder map)
// ---------------------------------------------------------------------------
class _LocationCard extends StatelessWidget {
  const _LocationCard({required this.listing});
  final Listing listing;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(Tokens.radiusS),
          child: Container(
            height: 150,
            width: double.infinity,
            color: Tokens.petrol.withValues(alpha: 0.08),
            alignment: Alignment.center,
            child: const Icon(
              AppIcons.location,
              size: 40,
              color: Tokens.petrol,
            ),
          ),
        ),
        const SizedBox(height: Tokens.sMd),
        Text('${listing.districtAr}، ${listing.cityAr}', style: AppText.body),
        const SizedBox(height: Tokens.sMd),
        SizedBox(
          width: double.infinity,
          child: OutlinedButton.icon(
            onPressed: () {},
            icon: const Icon(AppIcons.map, size: 18),
            label: Text(context.l10n.viewOnMap),
            style: OutlinedButton.styleFrom(
              foregroundColor: Tokens.petrol,
              side: const BorderSide(color: Tokens.petrol),
              minimumSize: const Size.fromHeight(48),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(Tokens.radiusS),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// Shared: hero gallery, status pill, description, bottom agent bar
// ---------------------------------------------------------------------------
class _HeroGallery extends StatefulWidget {
  const _HeroGallery({required this.images});
  final List<String> images;

  @override
  State<_HeroGallery> createState() => _HeroGalleryState();
}

class _HeroGalleryState extends State<_HeroGallery> {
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
      children: [
        PageView.builder(
          controller: _controller,
          itemCount: widget.images.length,
          onPageChanged: (i) => setState(() => _index = i),
          itemBuilder: (context, i) => GestureDetector(
            onTap: () =>
                GalleryViewer.open(context, widget.images, initialIndex: i),
            child: Image.network(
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
                  size: 48,
                ),
              ),
            ),
          ),
        ),
        if (widget.images.length > 1)
          PositionedDirectional(
            bottom: Tokens.sMd,
            start: 0,
            end: 0,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                for (var i = 0; i < widget.images.length; i++)
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 200),
                    margin: const EdgeInsets.symmetric(horizontal: 3),
                    width: i == _index ? 18 : 6,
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

class _StatusPill extends StatelessWidget {
  const _StatusPill();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: Tokens.sLg,
        vertical: Tokens.sSm,
      ),
      decoration: BoxDecoration(
        color: Tokens.gain.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(Tokens.radiusFull),
      ),
      child: Text(
        context.l10n.available,
        style: AppText.caption.copyWith(
          color: Tokens.gain,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

class _Description extends StatefulWidget {
  const _Description({required this.text});
  final String text;

  @override
  State<_Description> createState() => _DescriptionState();
}

class _DescriptionState extends State<_Description> {
  bool _expanded = false;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          widget.text,
          style: AppText.body.copyWith(color: Tokens.slate),
          maxLines: _expanded ? null : 3,
          overflow: _expanded ? TextOverflow.visible : TextOverflow.ellipsis,
        ),
        const SizedBox(height: Tokens.sSm),
        GestureDetector(
          onTap: () => setState(() => _expanded = !_expanded),
          child: Text(
            _expanded ? context.l10n.readLess : context.l10n.readMore,
            style: AppText.body.copyWith(
              color: Tokens.petrol,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ],
    );
  }
}

/// Bottom bar: agent summary + WhatsApp/Call (records an enquiry).
class _AgentBar extends ConsumerWidget {
  const _AgentBar({required this.listingId});
  final String listingId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    void contact(EnquiryChannel channel) {
      ref
          .read(enquiriesProvider.notifier)
          .add(listingId: listingId, channel: channel);
      if (channel == EnquiryChannel.call) {
        Contact.call(context);
      } else {
        Contact.whatsapp(context);
      }
    }

    return Container(
      decoration: BoxDecoration(
        color: Tokens.surface,
        boxShadow: AppShadows.float,
      ),
      padding: const EdgeInsets.fromLTRB(
        Tokens.sLg,
        Tokens.sMd,
        Tokens.sLg,
        Tokens.sMd,
      ),
      child: SafeArea(
        top: false,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: () => showBookViewingSheet(context, ref, listingId),
                style: FilledButton.styleFrom(
                  backgroundColor: Tokens.petrol,
                  minimumSize: const Size.fromHeight(48),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(Tokens.radiusFull),
                  ),
                ),
                icon: const Icon(AppIcons.calendar, size: 20),
                label: Text(l.requestViewing),
              ),
            ),
            const SizedBox(height: Tokens.sMd),
            Row(
              children: [
                CircleAvatar(
                  radius: 22,
                  backgroundColor: Tokens.line,
                  backgroundImage: const NetworkImage(DetailMock.agentImage),
                ),
                const SizedBox(width: Tokens.sMd),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        DetailMock.agentName,
                        style: AppText.body.copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      Text(
                        l.agentResponse,
                        style: AppText.caption.copyWith(color: Tokens.gain),
                        maxLines: 1,
                      ),
                    ],
                  ),
                ),
                _squareBtn(
                  icon: AppIcons.whatsapp,
                  color: Tokens.gain,
                  onTap: () => contact(EnquiryChannel.whatsapp),
                ),
                const SizedBox(width: Tokens.sSm),
                _squareBtn(
                  icon: AppIcons.call,
                  color: Tokens.petrol,
                  onTap: () => contact(EnquiryChannel.call),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _squareBtn({
    required IconData icon,
    required Color color,
    required VoidCallback onTap,
  }) {
    return Material(
      color: color.withValues(alpha: 0.12),
      borderRadius: BorderRadius.circular(Tokens.radiusS),
      child: InkWell(
        borderRadius: BorderRadius.circular(Tokens.radiusS),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(Tokens.sMd),
          child: Icon(icon, color: color, size: 24),
        ),
      ),
    );
  }
}
