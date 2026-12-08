import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:scrollable_positioned_list/scrollable_positioned_list.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/format/fmt.dart';
import '../../../core/l10n/l10n.dart';
import '../../../core/network/api_client.dart';
import '../../../core/units/unit_controller.dart';
import '../../../shared/models/listing.dart';
import '../../../shared/widgets/agency_logo.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../shared/widgets/gallery_viewer.dart';
import '../../../shared/widgets/glass.dart';
import '../../../shared/widgets/gradient_button.dart';
import '../../../shared/widgets/listing_card.dart';
import '../../../shared/widgets/price_text.dart';
import '../../../shared/widgets/skeleton.dart';
import '../../../shared/widgets/verification_seal.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_shadows.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../../agency/presentation/agency_screen.dart';
import '../../compare/compare_controller.dart';
import '../../enquiries/contact_listing.dart';
import '../../enquiries/domain/enquiry.dart';
import '../../recommendations/listing_rail.dart';
import '../../recommendations/recommendations.dart';
import '../../saved/controller/favourites_controller.dart';
import '../../search/data/search_repository.dart';
import '../../support/presentation/report_sheet.dart';
import '../../viewings/presentation/book_viewing_sheet.dart';

/// Property details page (BUILD-DOC 7.2). Sticky tab bar that scroll-spies to
/// sections (tap a tab → scrolls to it; scrolling updates the active tab).
///
/// Always fetches the listing from the API (deep links arrive without
/// `extra`); a passed [listing] only paints the page while that loads.
class ListingDetailScreen extends ConsumerStatefulWidget {
  const ListingDetailScreen({super.key, required this.listingId, this.listing});

  final String listingId;
  final Listing? listing;

  static const String path = '/listing';

  @override
  ConsumerState<ListingDetailScreen> createState() =>
      _ListingDetailScreenState();
}

enum _Section {
  overview,
  description,
  amenities,
  price,
  details,
  agency,
  location,
}

class _ListingDetailScreenState extends ConsumerState<ListingDetailScreen> {
  final ItemScrollController _scroll = ItemScrollController();
  final ItemPositionsListener _positions = ItemPositionsListener.create();
  final ScrollController _tabsScroll = ScrollController();
  final Map<_Section, GlobalKey> _tabKeys = {
    for (final s in _Section.values) s: GlobalKey(),
  };

  List<_Section> _sections = const [];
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
        .where((p) => p.itemTrailingEdge > 0.05)
        .toList();
    if (visible.isEmpty) return;
    visible.sort((a, b) => a.index.compareTo(b.index));
    final top = visible.first.index.clamp(0, _sections.length - 1);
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
      curve: Curves.easeInOutCubic,
    );
    _programmatic = false;
  }

  void _ensureTabVisible(int i) {
    final ctx = _tabKeys[_sections[i]]?.currentContext;
    if (ctx != null) {
      Scrollable.ensureVisible(
        ctx,
        duration: const Duration(milliseconds: 250),
        alignment: 0.5,
        curve: Curves.easeInOut,
      );
    }
  }

  String _tabLabel(AppLocalizations l, _Section s) => switch (s) {
    _Section.overview => l.tabOverview,
    _Section.description => l.tabDescription,
    _Section.amenities => l.tabAmenities,
    _Section.price => l.tabPrices,
    _Section.details => l.tabDetails,
    _Section.agency => l.tabAgency,
    _Section.location => l.tabLocation,
  };

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(listingDetailProvider(widget.listingId));
    final listing = async.asData?.value ?? widget.listing;
    final loc = context.l10n;

    if (listing == null) {
      return Scaffold(
        backgroundColor: Colors.transparent,
        body: SafeArea(
          child: Column(
            children: [
              _actionRowShell(),
              Expanded(
                child: async.hasError
                    ? EmptyState(
                        icon: AppIcons.error,
                        title: loc.propertyNotFound,
                        message: loc.loadErrorMsg,
                        actionLabel: loc.retry,
                        onAction: () => ref.invalidate(
                          listingDetailProvider(widget.listingId),
                        ),
                      )
                    : const _DetailSkeleton(),
              ),
            ],
          ),
        ),
      );
    }

    _sections = [
      _Section.overview,
      if (listing.descriptionAr.trim().isNotEmpty) _Section.description,
      if (listing.features.isNotEmpty) _Section.amenities,
      _Section.price,
      _Section.details,
      if (listing.agency != null) _Section.agency,
      _Section.location,
    ];
    if (_active >= _sections.length) _active = 0;

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            _actionRow(listing),
            _tabBar(loc),
            Expanded(
              child: ScrollablePositionedList.builder(
                itemScrollController: _scroll,
                itemPositionsListener: _positions,
                padding: const EdgeInsets.only(bottom: Tokens.s2xl),
                itemCount: _sections.length,
                itemBuilder: (context, i) => _section(_sections[i], listing),
              ),
            ),
          ],
        ),
      ),
      bottomNavigationBar: _ContactBar(listing: listing),
    );
  }

  Widget _actionRowShell() => Padding(
    padding: const EdgeInsets.fromLTRB(
      Tokens.sLg,
      Tokens.sSm,
      Tokens.sLg,
      Tokens.sSm,
    ),
    child: Row(
      children: [
        _circle(AppIcons.back, onTap: () => Navigator.of(context).maybePop()),
      ],
    ),
  );

  Widget _actionRow(Listing l) {
    final isFav = ref.watch(favouritesProvider).contains(l.id);
    final isComparing = ref.watch(compareProvider).any((e) => e.id == l.id);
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
        padding: const EdgeInsets.all(Tokens.sSm + 2),
        child: Icon(icon, fill: fill, size: 20, color: color),
      ),
    );
  }

  Widget _tabBar(AppLocalizations l) {
    return Container(
      height: 40,
      decoration: const BoxDecoration(
        border: Border(bottom: BorderSide(color: Tokens.line)),
      ),
      child: SingleChildScrollView(
        controller: _tabsScroll,
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: Tokens.sSm),
        child: Row(
          children: [
            for (var i = 0; i < _sections.length; i++)
              _TabChip(
                key: _tabKeys[_sections[i]],
                title: _tabLabel(l, _sections[i]),
                active: i == _active,
                onTap: () => _goto(i),
              ),
          ],
        ),
      ),
    );
  }

  Widget _section(_Section s, Listing l) {
    final loc = context.l10n;
    return switch (s) {
      _Section.overview => _Overview(listing: l),
      _Section.description => _Shell(
        title: loc.descriptionTitle,
        child: _Description(text: l.descriptionAr),
      ),
      _Section.amenities => _Shell(
        title: loc.amenitiesTitle,
        child: _Amenities(features: l.features),
      ),
      _Section.price => _Shell(
        title: loc.pricesTitle,
        child: _PriceTable(listing: l),
      ),
      _Section.details => _Shell(
        title: loc.detailsTitle,
        child: _DetailsTable(listing: l),
      ),
      _Section.agency => _Shell(
        title: loc.agencyTitle,
        child: _AgencyCard(agency: l.agency!),
      ),
      _Section.location => Column(
        children: [
          _Shell(
            title: loc.tabLocation,
            child: _LocationCard(listing: l),
          ),
          _Similar(listingId: l.id),
        ],
      ),
    };
  }
}

/// "عقارات مشابهة" rail at the bottom of the detail. Hidden when there are none.
class _Similar extends ConsumerWidget {
  const _Similar({required this.listingId});
  final String listingId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final similar =
        ref.watch(similarProvider(listingId)).asData?.value ?? const [];
    if (similar.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: Tokens.s2xl),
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
        padding: const EdgeInsets.symmetric(horizontal: Tokens.sMd),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          border: Border(
            bottom: BorderSide(
              color: active ? Tokens.petrol : Colors.transparent,
              width: 2,
            ),
          ),
        ),
        child: Text(
          title,
          style: AppText.caption.copyWith(
            color: active ? Tokens.petrol : Tokens.slate,
            fontWeight: active ? FontWeight.w700 : FontWeight.w500,
          ),
        ),
      ),
    );
  }
}

/// A titled section block on a white card.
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
        borderRadius: BorderRadius.circular(Tokens.radiusL),
        boxShadow: AppShadows.card,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (title != null) ...[
            Text(title!, style: AppText.title),
            const SizedBox(height: Tokens.sMd),
          ],
          child,
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Overview — gallery, title, badges, price, key stats
// ---------------------------------------------------------------------------
class _Overview extends ConsumerWidget {
  const _Overview({required this.listing});
  final Listing listing;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(height: 260, child: _HeroGallery(listing: listing)),
        Padding(
          padding: const EdgeInsets.fromLTRB(
            Tokens.sLg,
            Tokens.sLg,
            Tokens.sLg,
            0,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Wrap(
                spacing: Tokens.sSm,
                runSpacing: Tokens.sSm,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  _Pill(
                    label: listing.isReserved ? l.reserved : l.available,
                    color: listing.isReserved ? Tokens.amber : Tokens.gain,
                  ),
                  _Pill(
                    label: listing.purpose == Purpose.sale
                        ? l.forSale
                        : l.forRent,
                    color: Tokens.petrol,
                  ),
                  _Pill(label: listing.propertyTypeAr, color: Tokens.slate),
                  if (listing.isVerified)
                    const VerificationSeal(size: 22, showLabel: true),
                ],
              ),
              const SizedBox(height: Tokens.sMd),
              Text(
                listing.titleAr,
                style: AppText.displayS,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
              const SizedBox(height: Tokens.sXs),
              Row(
                children: [
                  const Icon(AppIcons.location, size: 16, color: Tokens.slate),
                  const SizedBox(width: Tokens.sXs),
                  Expanded(
                    child: Text(
                      '${listing.districtAr}، ${listing.cityAr}',
                      style: AppText.caption,
                    ),
                  ),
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
                      style: AppText.price(Tokens.fsDisplayS),
                    ),
                  ),
                  if (listing.priceDropped &&
                      listing.previousPrice != null) ...[
                    const SizedBox(width: Tokens.sSm),
                    Padding(
                      padding: const EdgeInsets.only(bottom: 3),
                      child: PriceText(
                        amount: listing.previousPrice!,
                        currency: listing.priceCurrency,
                        style: AppText.caption.copyWith(
                          decoration: TextDecoration.lineThrough,
                        ),
                      ),
                    ),
                  ],
                ],
              ),
              if (listing.priceDropped) ...[
                const SizedBox(height: Tokens.sSm),
                _PriceDropNote(listing: listing),
              ],
              const SizedBox(height: Tokens.sLg),
              _KeyStats(listing: listing),
            ],
          ),
        ),
      ],
    );
  }
}

class _Pill extends StatelessWidget {
  const _Pill({required this.label, required this.color});
  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: Tokens.sSm + 2,
        vertical: 2,
      ),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.10),
        borderRadius: BorderRadius.circular(Tokens.radiusFull),
      ),
      child: Text(
        label,
        style: AppText.caption.copyWith(
          color: color,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}

/// "انخفض السعر 4% · منذ 3 أيام" under the hero price.
class _PriceDropNote extends StatelessWidget {
  const _PriceDropNote({required this.listing});
  final Listing listing;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final prev = listing.previousPrice;
    final pct = prev == null || prev == 0
        ? 0
        : ((prev - listing.priceAmount) / prev * 100).round();
    final when = listing.priceChangedAtMillis == null
        ? null
        : freshnessLabel(
            l,
            DateTime.now()
                .difference(
                  DateTime.fromMillisecondsSinceEpoch(
                    listing.priceChangedAtMillis!,
                  ),
                )
                .inDays,
          );
    return Row(
      children: [
        const Icon(AppIcons.priceDrop, size: 16, color: Tokens.gain),
        const SizedBox(width: Tokens.sXs),
        Flexible(
          child: Text(
            [
              if (pct > 0) l.priceDropPct(Fmt.number(pct)) else l.priceDropped,
              ?when,
            ].join(' · '),
            style: AppText.caption.copyWith(
              color: Tokens.gain,
              fontWeight: FontWeight.w600,
            ),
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
    final stats = <Widget>[
      _stat(AppIcons.area, areaLabel(l, listing.areaSize, unit), l.statArea),
      if (listing.bedrooms > 0)
        _stat(AppIcons.bed, Fmt.number(listing.bedrooms), l.statRooms),
      if (listing.bathrooms > 0)
        _stat(AppIcons.bath, Fmt.number(listing.bathrooms), l.statBaths),
      _stat(AppIcons.camera, Fmt.number(listing.photoCount), l.statPhotos),
    ];
    return Container(
      padding: const EdgeInsets.symmetric(vertical: Tokens.sMd),
      decoration: BoxDecoration(
        color: Tokens.surface,
        borderRadius: BorderRadius.circular(Tokens.radiusL),
        boxShadow: AppShadows.card,
      ),
      child: Row(
        children: [
          for (var i = 0; i < stats.length; i++) ...[
            Expanded(child: stats[i]),
            if (i != stats.length - 1)
              const SizedBox(
                height: 32,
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
        Icon(icon, size: 18, color: Tokens.petrol),
        const SizedBox(height: 2),
        Text(
          value,
          style: AppText.label,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        Text(label, style: AppText.caption),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// Amenities — the listing's Feature list from the API
// ---------------------------------------------------------------------------
class _Amenities extends StatefulWidget {
  const _Amenities({required this.features});
  final List<ListingFeature> features;

  @override
  State<_Amenities> createState() => _AmenitiesState();
}

class _AmenitiesState extends State<_Amenities> {
  static const _collapsed = 6;
  bool _all = false;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final items = widget.features;
    final shown = _all ? items : items.take(_collapsed).toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        LayoutBuilder(
          builder: (context, c) {
            const spacing = Tokens.sMd;
            final w = (c.maxWidth - spacing) / 2;
            return Wrap(
              spacing: spacing,
              runSpacing: Tokens.sMd,
              children: [
                for (final f in shown)
                  SizedBox(
                    width: w,
                    child: Row(
                      children: [
                        Container(
                          width: 32,
                          height: 32,
                          decoration: BoxDecoration(
                            color: Tokens.petrol.withValues(alpha: 0.08),
                            borderRadius: BorderRadius.circular(Tokens.radiusM),
                          ),
                          child: Icon(
                            AppIcons.feature(f.icon),
                            size: 18,
                            color: Tokens.petrol,
                          ),
                        ),
                        const SizedBox(width: Tokens.sSm),
                        Expanded(
                          child: Text(
                            f.labelAr,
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
        if (items.length > _collapsed) ...[
          const SizedBox(height: Tokens.sMd),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton(
              onPressed: () => setState(() => _all = !_all),
              child: Text(
                _all
                    ? l.readLess
                    : l.showAllAmenities(Fmt.number(items.length)),
              ),
            ),
          ),
        ],
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// Price — current, per area, and the recent drop when there is one
// ---------------------------------------------------------------------------
class _PriceTable extends ConsumerWidget {
  const _PriceTable({required this.listing});
  final Listing listing;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final unit = ref.watch(unitProvider);
    final cur = listing.priceCurrency == 'USD' ? l.currencyUsd : l.currencyIqd;
    final perM2 = listing.areaSize == 0
        ? 0
        : (listing.priceAmount / listing.areaSize).round();
    final prev = listing.previousPrice;
    final rows = <(String, String)>[
      (l.fieldPrice, '${Fmt.number(listing.priceAmount)} $cur'),
      if (perM2 > 0)
        (pricePerAreaField(l, unit), '${perAreaPrice(perM2, unit)} $cur'),
      if (listing.priceDropped && prev != null) ...[
        (l.fieldPreviousPrice, '${Fmt.number(prev)} $cur'),
        (l.fieldPriceDrop, '${Fmt.number(prev - listing.priceAmount)} $cur'),
      ],
    ];
    return _KvTable(rows: rows);
  }
}

// ---------------------------------------------------------------------------
// Details — real fields only
// ---------------------------------------------------------------------------
class _DetailsTable extends ConsumerWidget {
  const _DetailsTable({required this.listing});
  final Listing listing;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final unit = ref.watch(unitProvider);
    return _KvTable(
      rows: [
        (l.fieldType, listing.propertyTypeAr),
        (
          l.fieldPurpose,
          listing.purpose == Purpose.sale ? l.forSale : l.forRent,
        ),
        (l.fieldArea, areaLabel(l, listing.areaSize, unit)),
        if (listing.bedrooms > 0)
          (l.fieldBedrooms, Fmt.number(listing.bedrooms)),
        if (listing.bathrooms > 0)
          (l.fieldBathrooms, Fmt.number(listing.bathrooms)),
        (l.fieldDistrict, '${listing.districtAr}، ${listing.cityAr}'),
        (l.fieldReference, Fmt.iso(listing.referenceCode)),
        (l.fieldPublished, freshnessLabel(l, listing.postedDaysAgo)),
      ],
    );
  }
}

class _KvTable extends StatelessWidget {
  const _KvTable({required this.rows});
  final List<(String, String)> rows;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        for (var i = 0; i < rows.length; i++) ...[
          if (i > 0) const Divider(height: 1),
          Padding(
            padding: const EdgeInsets.symmetric(vertical: Tokens.sSm + 2),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    rows[i].$1,
                    style: AppText.body.copyWith(color: Tokens.slate),
                  ),
                ),
                const SizedBox(width: Tokens.sMd),
                ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 210),
                  child: Text(
                    rows[i].$2,
                    style: AppText.label,
                    textAlign: TextAlign.end,
                  ),
                ),
              ],
            ),
          ),
        ],
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// Agency — who presents the listing (never the owner)
// ---------------------------------------------------------------------------
class _AgencyCard extends StatelessWidget {
  const _AgencyCard({required this.agency});
  final ListingAgency agency;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final sub = [
      if (agency.listingsCount != null)
        l.agencyListingsCount(Fmt.number(agency.listingsCount!)),
      if (agency.licenseNumber != null && agency.licenseNumber!.isNotEmpty)
        l.agencyLicense(Fmt.iso(agency.licenseNumber!)),
    ];
    return Column(
      children: [
        Row(
          children: [
            AgencyLogo(url: agency.logoUrl, name: agency.nameAr, size: 48),
            const SizedBox(width: Tokens.sMd),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    agency.nameAr,
                    style: AppText.label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  for (final s in sub) Text(s, style: AppText.caption),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: Tokens.sMd),
        SizedBox(
          width: double.infinity,
          child: OutlinedButton.icon(
            onPressed: () => context.push(
              '${AgencyScreen.path}/${agency.id}',
              extra: agency.nameAr,
            ),
            icon: const Icon(AppIcons.agencyStore, size: 18),
            label: Text(l.agencyViewListings),
          ),
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// Location — district + open in the phone's maps app
// ---------------------------------------------------------------------------
class _LocationCard extends StatelessWidget {
  const _LocationCard({required this.listing});
  final Listing listing;

  @override
  Widget build(BuildContext context) {
    final place = '${listing.districtAr}، ${listing.cityAr}';
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Icon(AppIcons.location, size: 18, color: Tokens.petrol),
            const SizedBox(width: Tokens.sSm),
            Expanded(child: Text(place, style: AppText.body)),
          ],
        ),
        const SizedBox(height: Tokens.sXs),
        Text(context.l10n.locationApproxNote, style: AppText.caption),
        const SizedBox(height: Tokens.sMd),
        SizedBox(
          width: double.infinity,
          child: OutlinedButton.icon(
            // Opens the district in the system maps app (no exact pin is
            // published for listings).
            onPressed: () => launchUrl(
              Uri.https('maps.apple.com', '/', {'q': place}),
              mode: LaunchMode.externalApplication,
            ),
            icon: const Icon(AppIcons.map, size: 18),
            label: Text(context.l10n.viewOnMap),
          ),
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------
// Hero gallery with counter
// ---------------------------------------------------------------------------
class _HeroGallery extends StatefulWidget {
  const _HeroGallery({required this.listing});
  final Listing listing;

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
    final images = widget.listing.images;
    final l = context.l10n;
    return Stack(
      fit: StackFit.expand,
      children: [
        if (images.isEmpty)
          const ListingImage(url: '')
        else
          PageView.builder(
            controller: _controller,
            itemCount: images.length,
            onPageChanged: (i) => setState(() => _index = i),
            itemBuilder: (context, i) => GestureDetector(
              onTap: () => GalleryViewer.open(context, images, initialIndex: i),
              child: ListingImage(url: images[i]),
            ),
          ),
        if (widget.listing.isFeatured)
          PositionedDirectional(
            top: Tokens.sMd,
            start: Tokens.sMd,
            child: CardBadge(label: l.featuredBadge, featured: true),
          ),
        if (images.length > 1)
          PositionedDirectional(
            bottom: Tokens.sMd,
            end: Tokens.sMd,
            child: GestureDetector(
              onTap: () =>
                  GalleryViewer.open(context, images, initialIndex: _index),
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: Tokens.sSm + 2,
                  vertical: Tokens.sXs,
                ),
                decoration: BoxDecoration(
                  color: Tokens.ink.withValues(alpha: 0.55),
                  borderRadius: BorderRadius.circular(Tokens.radiusFull),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(AppIcons.camera, size: 14, color: Colors.white),
                    const SizedBox(width: Tokens.sXs),
                    Text(
                      Fmt.iso('${_index + 1} / ${images.length}'),
                      style: AppText.caption.copyWith(color: Colors.white),
                    ),
                  ],
                ),
              ),
            ),
          ),
      ],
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
    final long = widget.text.length > 160;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          widget.text,
          style: AppText.body.copyWith(color: Tokens.slate),
          maxLines: _expanded || !long ? null : 4,
          overflow: _expanded || !long
              ? TextOverflow.visible
              : TextOverflow.ellipsis,
        ),
        if (long) ...[
          const SizedBox(height: Tokens.sXs),
          GestureDetector(
            onTap: () => setState(() => _expanded = !_expanded),
            child: Text(
              _expanded ? context.l10n.readLess : context.l10n.readMore,
              style: AppText.label.copyWith(color: Tokens.petrol),
            ),
          ),
        ],
      ],
    );
  }
}

/// Bottom bar: request a viewing (primary) + WhatsApp / call the agency. Both
/// contacts go through POST /listings/:id/contact, which records a lead and
/// returns the agency's number to dial.
class _ContactBar extends ConsumerStatefulWidget {
  const _ContactBar({required this.listing});
  final Listing listing;

  @override
  ConsumerState<_ContactBar> createState() => _ContactBarState();
}

class _ContactBarState extends ConsumerState<_ContactBar> {
  EnquiryChannel? _busy;

  Future<void> _contact(EnquiryChannel channel) async {
    if (_busy != null) return;
    setState(() => _busy = channel);
    try {
      await contactListing(context, ref, widget.listing.id, channel);
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    // canContact is null on feed-shaped data (still loading): allow the tap,
    // the API answers with or without a number.
    final agency = widget.listing.agency;
    final canContact = agency?.canContact ?? true;
    return Container(
      decoration: const BoxDecoration(
        color: Tokens.surface,
        boxShadow: AppShadows.float,
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(Tokens.radiusXl),
        ),
      ),
      padding: const EdgeInsets.fromLTRB(
        Tokens.sLg,
        Tokens.sMd,
        Tokens.sLg,
        Tokens.sSm,
      ),
      child: SafeArea(
        top: false,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox(
              width: double.infinity,
              child: GradientButton(
                label: l.requestViewing,
                icon: AppIcons.calendar,
                onPressed: () =>
                    showBookViewingSheet(context, ref, widget.listing.id),
              ),
            ),
            const SizedBox(height: Tokens.sMd),
            Row(
              children: [
                AgencyLogo(
                  url: agency?.logoUrl,
                  name: agency?.nameAr ?? widget.listing.agencyNameAr,
                  size: 40,
                ),
                const SizedBox(width: Tokens.sMd),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        agency?.nameAr ?? widget.listing.agencyNameAr,
                        style: AppText.label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      Text(l.agencyTitle, style: AppText.caption, maxLines: 1),
                    ],
                  ),
                ),
                _SquareBtn(
                  icon: AppIcons.whatsapp,
                  color: Tokens.gain,
                  label: l.whatsapp,
                  busy: _busy == EnquiryChannel.whatsapp,
                  onTap: canContact
                      ? () => _contact(EnquiryChannel.whatsapp)
                      : null,
                ),
                const SizedBox(width: Tokens.sSm),
                _SquareBtn(
                  icon: AppIcons.call,
                  color: Tokens.petrol,
                  label: l.call,
                  busy: _busy == EnquiryChannel.call,
                  onTap: canContact
                      ? () => _contact(EnquiryChannel.call)
                      : null,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _SquareBtn extends StatelessWidget {
  const _SquareBtn({
    required this.icon,
    required this.color,
    required this.label,
    required this.onTap,
    this.busy = false,
  });

  final IconData icon;
  final Color color;
  final String label;
  final VoidCallback? onTap;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: label,
      child: Opacity(
        opacity: onTap == null ? 0.4 : 1,
        child: Material(
          color: color.withValues(alpha: 0.10),
          borderRadius: BorderRadius.circular(Tokens.radiusM),
          child: InkWell(
            borderRadius: BorderRadius.circular(Tokens.radiusM),
            onTap: onTap,
            child: SizedBox(
              width: 44,
              height: 44,
              child: Center(
                child: busy
                    ? SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: color,
                        ),
                      )
                    : Icon(icon, color: color, size: 22),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _DetailSkeleton extends StatelessWidget {
  const _DetailSkeleton();

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(Tokens.sLg),
      children: const [
        SkeletonBox(height: 240, radius: Tokens.radiusL),
        SizedBox(height: Tokens.sLg),
        SkeletonBox(width: 120, height: 18),
        SizedBox(height: Tokens.sMd),
        SkeletonBox(width: 260, height: 22),
        SizedBox(height: Tokens.sMd),
        SkeletonBox(width: 180, height: 26),
        SizedBox(height: Tokens.sLg),
        SkeletonBox(height: 72, radius: Tokens.radiusL),
      ],
    );
  }
}
