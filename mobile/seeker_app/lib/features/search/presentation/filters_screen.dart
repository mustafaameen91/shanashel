import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/l10n.dart';
import '../../../shared/models/listing.dart';
import '../../../shared/widgets/glass.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../../taxonomy/taxonomy.dart';
import '../controller/filters_controller.dart';
import '../data/search_repository.dart';
import '../domain/search_filters.dart';

/// The search filters sheet (BUILD-DOC 6.2). Edits a local draft, then applies
/// it to [searchFiltersProvider] which the feed watches.
class FiltersScreen extends ConsumerStatefulWidget {
  const FiltersScreen({super.key});

  static const String path = '/filters';

  @override
  ConsumerState<FiltersScreen> createState() => _FiltersScreenState();
}

class _FiltersScreenState extends ConsumerState<FiltersScreen> {
  late SearchFilters _draft;
  late final TextEditingController _minPrice;
  late final TextEditingController _maxPrice;

  @override
  void initState() {
    super.initState();
    _draft = ref.read(searchFiltersProvider);
    _minPrice = TextEditingController(text: _draft.priceMin?.toString() ?? '');
    _maxPrice = TextEditingController(text: _draft.priceMax?.toString() ?? '');
  }

  @override
  void dispose() {
    _minPrice.dispose();
    _maxPrice.dispose();
    super.dispose();
  }

  void _apply() {
    ref.read(searchFiltersProvider.notifier).apply(_draft);
    Navigator.of(context).pop();
  }

  void _reset() {
    setState(() {
      _draft = const SearchFilters();
      _minPrice.clear();
      _maxPrice.clear();
    });
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    // Districts come from the admin-managed taxonomy; fall back to the sample
    // districts only if it hasn't loaded yet so the filter is never empty.
    final taxDistricts = taxonomyOrFallback(ref).districts
        .map((d) => d.nameAr)
        .toList();
    final districts = taxDistricts.isNotEmpty
        ? taxDistricts
        : availableDistricts();

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            _TopBar(title: l.filtersTitle),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(
                  Tokens.sLg,
                  Tokens.sSm,
                  Tokens.sLg,
                  Tokens.s3xl,
                ),
                children: [
                  // Purpose
                  _Label(l.filterPurpose),
                  const SizedBox(height: Tokens.sMd),
                  _Segment(
                    options: [l.filterAny, l.forSale, l.forRent],
                    selectedIndex: _draft.purpose == null
                        ? 0
                        : (_draft.purpose == Purpose.sale ? 1 : 2),
                    onChanged: (i) => setState(() {
                      _draft = _draft.copyWith(
                        clearPurpose: i == 0,
                        purpose: i == 1
                            ? Purpose.sale
                            : (i == 2 ? Purpose.rent : null),
                      );
                    }),
                  ),
                  const SizedBox(height: Tokens.s2xl),

                  // Price
                  _Label(l.filterPrice),
                  const SizedBox(height: Tokens.sMd),
                  Row(
                    children: [
                      Expanded(
                        child: _PriceField(
                          hint: l.filterPriceMin,
                          controller: _minPrice,
                          onChanged: (v) => setState(() {
                            _draft = _draft.copyWith(
                              priceMin: v,
                              clearPriceMin: v == null,
                            );
                          }),
                        ),
                      ),
                      const SizedBox(width: Tokens.sMd),
                      Expanded(
                        child: _PriceField(
                          hint: l.filterPriceMax,
                          controller: _maxPrice,
                          onChanged: (v) => setState(() {
                            _draft = _draft.copyWith(
                              priceMax: v,
                              clearPriceMax: v == null,
                            );
                          }),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: Tokens.s2xl),

                  // Bedrooms
                  _Label(l.filterBedrooms),
                  const SizedBox(height: Tokens.sMd),
                  _CountChips(
                    values: const [null, 1, 2, 3, 4],
                    selected: _draft.minBeds,
                    anyLabel: l.filterAny,
                    onSelected: (v) => setState(() {
                      _draft = _draft.copyWith(
                        minBeds: v,
                        clearMinBeds: v == null,
                      );
                    }),
                  ),
                  const SizedBox(height: Tokens.s2xl),

                  // Bathrooms
                  _Label(l.filterBathrooms),
                  const SizedBox(height: Tokens.sMd),
                  _CountChips(
                    values: const [null, 1, 2, 3],
                    selected: _draft.minBaths,
                    anyLabel: l.filterAny,
                    onSelected: (v) => setState(() {
                      _draft = _draft.copyWith(
                        minBaths: v,
                        clearMinBaths: v == null,
                      );
                    }),
                  ),
                  const SizedBox(height: Tokens.s2xl),

                  // Location (multi-select districts)
                  _Label(l.filterLocation),
                  const SizedBox(height: Tokens.sMd),
                  Wrap(
                    spacing: Tokens.sSm,
                    runSpacing: Tokens.sSm,
                    children: [
                      for (final d in districts)
                        _Chip(
                          label: d,
                          selected: _draft.districts.contains(d),
                          onTap: () => setState(() {
                            final next = {..._draft.districts};
                            next.contains(d) ? next.remove(d) : next.add(d);
                            _draft = _draft.copyWith(districts: next);
                          }),
                        ),
                    ],
                  ),
                  const SizedBox(height: Tokens.s2xl),

                  // Verified only
                  _VerifiedRow(
                    label: l.filterVerifiedOnly,
                    value: _draft.verifiedOnly,
                    onChanged: (v) => setState(
                      () => _draft = _draft.copyWith(verifiedOnly: v),
                    ),
                  ),
                  const SizedBox(height: Tokens.s2xl),

                  // Sort
                  _Label(l.filterSort),
                  const SizedBox(height: Tokens.sMd),
                  for (final s in SortOption.values) ...[
                    _SortRow(
                      label: _sortLabel(l, s),
                      selected: _draft.sort == s,
                      onTap: () =>
                          setState(() => _draft = _draft.copyWith(sort: s)),
                    ),
                    const SizedBox(height: Tokens.sSm),
                  ],
                ],
              ),
            ),
            _Footer(
              resetLabel: l.filterReset,
              applyLabel: l.filterShowResults,
              onReset: _reset,
              onApply: _apply,
            ),
          ],
        ),
      ),
    );
  }

  String _sortLabel(AppLocalizations l, SortOption s) => switch (s) {
    SortOption.relevance => l.sortRelevance,
    SortOption.newest => l.sortNewest,
    SortOption.priceAsc => l.sortPriceAsc,
    SortOption.priceDesc => l.sortPriceDesc,
  };
}

class _Label extends StatelessWidget {
  const _Label(this.text);
  final String text;
  @override
  Widget build(BuildContext context) => Text(text, style: AppText.title);
}

class _Segment extends StatelessWidget {
  const _Segment({
    required this.options,
    required this.selectedIndex,
    required this.onChanged,
  });
  final List<String> options;
  final int selectedIndex;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: Tokens.paper,
        borderRadius: BorderRadius.circular(Tokens.radiusFull),
        border: Border.all(color: Tokens.line),
      ),
      child: Row(
        children: [
          for (var i = 0; i < options.length; i++)
            Expanded(
              child: GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: () => onChanged(i),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 160),
                  padding: const EdgeInsets.symmetric(vertical: Tokens.sMd),
                  decoration: BoxDecoration(
                    color: i == selectedIndex
                        ? Tokens.petrol
                        : Colors.transparent,
                    borderRadius: BorderRadius.circular(Tokens.radiusFull),
                  ),
                  child: Text(
                    options[i],
                    textAlign: TextAlign.center,
                    style: AppText.caption.copyWith(
                      color: i == selectedIndex ? Colors.white : Tokens.slate,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _PriceField extends StatelessWidget {
  const _PriceField({
    required this.hint,
    required this.controller,
    required this.onChanged,
  });
  final String hint;
  final TextEditingController controller;
  final ValueChanged<num?> onChanged;

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: controller,
      keyboardType: TextInputType.number,
      inputFormatters: [FilteringTextInputFormatter.digitsOnly],
      style: AppText.body,
      onChanged: (t) => onChanged(t.isEmpty ? null : num.tryParse(t)),
      decoration: InputDecoration(
        hintText: hint,
        hintStyle: AppText.body.copyWith(color: Tokens.slate),
        filled: true,
        fillColor: Tokens.surface,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: Tokens.sLg,
          vertical: Tokens.sMd,
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(Tokens.radiusM),
          borderSide: const BorderSide(color: Tokens.line),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(Tokens.radiusM),
          borderSide: const BorderSide(color: Tokens.petrol, width: 1.5),
        ),
      ),
    );
  }
}

class _CountChips extends StatelessWidget {
  const _CountChips({
    required this.values,
    required this.selected,
    required this.anyLabel,
    required this.onSelected,
  });
  final List<int?> values;
  final int? selected;
  final String anyLabel;
  final ValueChanged<int?> onSelected;

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: Tokens.sSm,
      runSpacing: Tokens.sSm,
      children: [
        for (final v in values)
          _Chip(
            label: v == null ? anyLabel : (v == 4 ? '+4' : '$v'),
            selected: selected == v,
            onTap: () => onSelected(v),
          ),
      ],
    );
  }
}

class _Chip extends StatelessWidget {
  const _Chip({
    required this.label,
    required this.selected,
    required this.onTap,
  });
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(
          horizontal: Tokens.sLg,
          vertical: Tokens.sMd,
        ),
        decoration: BoxDecoration(
          color: selected ? Tokens.petrol : Tokens.surface,
          borderRadius: BorderRadius.circular(Tokens.radiusFull),
          border: Border.all(color: selected ? Tokens.petrol : Tokens.line),
        ),
        child: Text(
          label,
          style: AppText.caption.copyWith(
            color: selected ? Colors.white : Tokens.ink,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
    );
  }
}

class _VerifiedRow extends StatelessWidget {
  const _VerifiedRow({
    required this.label,
    required this.value,
    required this.onChanged,
  });
  final String label;
  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: Tokens.sLg,
        vertical: Tokens.sSm,
      ),
      decoration: BoxDecoration(
        color: Tokens.surface,
        borderRadius: BorderRadius.circular(Tokens.radiusM),
        border: Border.all(color: Tokens.line),
      ),
      child: Row(
        children: [
          const Icon(AppIcons.verified, size: 20, color: Tokens.petrol),
          const SizedBox(width: Tokens.sMd),
          Expanded(child: Text(label, style: AppText.body)),
          Switch(
            value: value,
            onChanged: onChanged,
            activeTrackColor: Tokens.petrol,
          ),
        ],
      ),
    );
  }
}

class _SortRow extends StatelessWidget {
  const _SortRow({
    required this.label,
    required this.selected,
    required this.onTap,
  });
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(Tokens.sLg),
        decoration: BoxDecoration(
          color: selected
              ? Tokens.petrol.withValues(alpha: 0.08)
              : Tokens.surface,
          borderRadius: BorderRadius.circular(Tokens.radiusM),
          border: Border.all(
            color: selected ? Tokens.petrol : Tokens.line,
            width: selected ? 1.5 : 1,
          ),
        ),
        child: Row(
          children: [
            Expanded(
              child: Text(
                label,
                style: AppText.body.copyWith(
                  fontWeight: FontWeight.w600,
                  color: selected ? Tokens.petrol : Tokens.ink,
                ),
              ),
            ),
            if (selected)
              const Icon(AppIcons.check, size: 20, color: Tokens.petrol),
          ],
        ),
      ),
    );
  }
}

class _Footer extends StatelessWidget {
  const _Footer({
    required this.resetLabel,
    required this.applyLabel,
    required this.onReset,
    required this.onApply,
  });
  final String resetLabel;
  final String applyLabel;
  final VoidCallback onReset;
  final VoidCallback onApply;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(color: Tokens.surface),
      padding: const EdgeInsets.fromLTRB(
        Tokens.sLg,
        Tokens.sMd,
        Tokens.sLg,
        Tokens.sMd,
      ),
      child: SafeArea(
        top: false,
        child: Row(
          children: [
            OutlinedButton(
              onPressed: onReset,
              style: OutlinedButton.styleFrom(
                minimumSize: const Size(0, 52),
                padding: const EdgeInsets.symmetric(horizontal: Tokens.s2xl),
                side: const BorderSide(color: Tokens.line),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(Tokens.radiusFull),
                ),
              ),
              child: Text(
                resetLabel,
                style: AppText.bodyL.copyWith(
                  color: Tokens.ink,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            const SizedBox(width: Tokens.sMd),
            Expanded(
              child: FilledButton(
                onPressed: onApply,
                style: FilledButton.styleFrom(
                  backgroundColor: Tokens.petrol,
                  foregroundColor: Colors.white,
                  minimumSize: const Size.fromHeight(52),
                  textStyle: AppText.bodyL.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(Tokens.radiusFull),
                  ),
                ),
                child: Text(applyLabel),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _TopBar extends StatelessWidget {
  const _TopBar({required this.title});
  final String title;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        Tokens.sLg,
        Tokens.sSm,
        Tokens.sLg,
        Tokens.sSm,
      ),
      child: Row(
        children: [
          GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () => Navigator.of(context).maybePop(),
            child: const GlassSurface(
              circle: true,
              padding: EdgeInsets.all(Tokens.sMd),
              child: Icon(AppIcons.back, size: 22, color: Tokens.ink),
            ),
          ),
          Expanded(
            child: Text(
              title,
              textAlign: TextAlign.center,
              style: AppText.title,
            ),
          ),
          const SizedBox(width: 46),
        ],
      ),
    );
  }
}
