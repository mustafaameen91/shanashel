import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/l10n/l10n.dart';
import '../../core/units/area_unit.dart';
import '../../core/units/unit_controller.dart';
import '../../shared/models/listing.dart';
import '../../shared/widgets/empty_state.dart';
import '../../shared/widgets/price_text.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import '../listing_detail/presentation/listing_detail_screen.dart';
import 'compare_controller.dart';
import '../../shared/widgets/sub_page_header.dart';

/// Side-by-side comparison of up to 4 listings (Task 14). The label column is
/// pinned; the listing columns scroll horizontally. Row heights are fixed so
/// the two independent columns stay aligned.
class CompareScreen extends ConsumerWidget {
  const CompareScreen({super.key});

  static const String path = '/compare';

  static const double _labelW = 96;
  static const double _colW = 158;
  static const double _headerH = 168;
  static const double _rowH = 52;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final items = ref.watch(compareProvider);
    final unit = ref.watch(unitProvider);

    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: SubPageHeader(
        title: l.compareTitle,
        actions: [
          if (items.isNotEmpty)
            HeaderChip(
              icon: AppIcons.delete,
              semanticLabel: l.compareClear,
              onTap: () => ref.read(compareProvider.notifier).clear(),
            ),
        ],
      ),
      body: items.isEmpty
          ? EmptyState(
              icon: AppIcons.compare,
              title: l.compareEmpty,
              message: l.compareEmptyHint,
            )
          : _Table(
              items: items,
              unit: unit,
              onRemove: (id) => ref.read(compareProvider.notifier).remove(id),
              onOpen: (listing) => context.push(
                '${ListingDetailScreen.path}/${listing.id}',
                extra: listing,
              ),
            ),
    );
  }
}

class _Row {
  const _Row(this.label, this.cell);
  final String label;
  final Widget Function(Listing l, _Ctx ctx) cell;
}

/// Shared context passed to each cell builder (localization, unit, superlatives).
class _Ctx {
  const _Ctx(this.l, this.unit, this.minPrice, this.maxArea);
  final AppLocalizations l;
  final AreaUnit unit;
  final num minPrice;
  final num maxArea;
}

class _Table extends StatelessWidget {
  const _Table({
    required this.items,
    required this.unit,
    required this.onRemove,
    required this.onOpen,
  });

  final List<Listing> items;
  final AreaUnit unit;
  final ValueChanged<String> onRemove;
  final ValueChanged<Listing> onOpen;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final minPrice = items
        .map((e) => e.priceAmount)
        .reduce((a, b) => a < b ? a : b);
    final maxArea = items
        .map((e) => e.areaSize)
        .reduce((a, b) => a > b ? a : b);
    final ctx = _Ctx(l, unit, minPrice, maxArea);

    final rows = <_Row>[
      _Row(l.compareRowPrice, (li, c) => _priceCell(li, c)),
      _Row(l.compareRowType, (li, c) => _text(li.propertyTypeAr)),
      _Row(
        l.compareRowPurpose,
        (li, c) =>
            _text(li.purpose == Purpose.sale ? c.l.forSale : c.l.forRent),
      ),
      _Row(l.compareRowArea, (li, c) => _areaCell(li, c)),
      _Row(l.compareRowBeds, (li, c) => _text('${li.bedrooms}')),
      _Row(l.compareRowBaths, (li, c) => _text('${li.bathrooms}')),
      _Row(l.compareRowDistrict, (li, c) => _text(li.districtAr)),
      _Row(l.compareRowAgency, (li, c) => _text(li.agencyNameAr)),
      _Row(l.compareRowVerified, (li, c) => _verifiedCell(li)),
    ];

    return SingleChildScrollView(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Pinned label column.
          Column(
            children: [
              const SizedBox(
                width: CompareScreen._labelW,
                height: CompareScreen._headerH,
              ),
              for (final r in rows)
                Container(
                  width: CompareScreen._labelW,
                  height: CompareScreen._rowH,
                  alignment: AlignmentDirectional.centerStart,
                  padding: const EdgeInsets.symmetric(horizontal: Tokens.sMd),
                  decoration: const BoxDecoration(
                    border: Border(bottom: BorderSide(color: Tokens.line)),
                  ),
                  child: Text(
                    r.label,
                    style: AppText.caption.copyWith(
                      color: Tokens.slate,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
            ],
          ),
          // Scrollable listing columns.
          Expanded(
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [for (final li in items) _column(li, ctx, rows)],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _column(Listing li, _Ctx ctx, List<_Row> rows) {
    return SizedBox(
      width: CompareScreen._colW,
      child: Column(
        children: [
          _header(li),
          for (final r in rows)
            Container(
              height: CompareScreen._rowH,
              width: double.infinity,
              alignment: Alignment.center,
              padding: const EdgeInsets.symmetric(horizontal: Tokens.sSm),
              decoration: const BoxDecoration(
                border: Border(
                  bottom: BorderSide(color: Tokens.line),
                  right: BorderSide(color: Tokens.line),
                ),
              ),
              child: r.cell(li, ctx),
            ),
        ],
      ),
    );
  }

  Widget _header(Listing li) {
    return SizedBox(
      height: CompareScreen._headerH,
      child: Padding(
        padding: const EdgeInsets.all(Tokens.sSm),
        child: GestureDetector(
          onTap: () => onOpen(li),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(Tokens.radiusM),
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      Image.network(
                        li.imageUrl,
                        fit: BoxFit.cover,
                        errorBuilder: (c, _, _) => Container(
                          color: Tokens.petrol.withValues(alpha: 0.08),
                          child: const Icon(
                            AppIcons.home,
                            color: Tokens.petrol,
                          ),
                        ),
                      ),
                      PositionedDirectional(
                        top: 4,
                        end: 4,
                        child: GestureDetector(
                          onTap: () => onRemove(li.id),
                          child: const CircleAvatar(
                            radius: 13,
                            backgroundColor: Colors.black45,
                            child: Icon(
                              AppIcons.close,
                              size: 15,
                              color: Colors.white,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: Tokens.sXs),
              Text(
                li.titleAr,
                style: AppText.caption.copyWith(fontWeight: FontWeight.w700),
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
              ),
            ],
          ),
        ),
      ),
    );
  }

  static Widget _text(String v) => Text(
    v,
    style: AppText.caption.copyWith(color: Tokens.ink),
    maxLines: 2,
    overflow: TextOverflow.ellipsis,
    textAlign: TextAlign.center,
  );

  static Widget _priceCell(Listing li, _Ctx c) {
    final best = li.priceAmount == c.minPrice;
    return PriceText(
      amount: li.priceAmount,
      currency: li.priceCurrency,
      style: AppText.body.copyWith(
        fontWeight: FontWeight.w800,
        color: best ? Tokens.petrol : Tokens.ink,
      ),
    );
  }

  static Widget _areaCell(Listing li, _Ctx c) {
    final best = li.areaSize == c.maxArea;
    return Text(
      areaLabel(c.l, li.areaSize, c.unit),
      textAlign: TextAlign.center,
      style: AppText.caption.copyWith(
        fontWeight: FontWeight.w700,
        color: best ? Tokens.petrol : Tokens.ink,
      ),
    );
  }

  static Widget _verifiedCell(Listing li) => Icon(
    li.isVerified ? AppIcons.verified : AppIcons.close,
    fill: li.isVerified ? 1 : 0,
    size: 20,
    color: li.isVerified ? Tokens.brass : Tokens.slate,
  );
}
