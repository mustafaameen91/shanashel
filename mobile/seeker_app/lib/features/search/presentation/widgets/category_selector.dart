import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_symbols_icons/symbols.dart';

import '../../../../core/l10n/l10n.dart';
import '../../../taxonomy/taxonomy.dart';
import '../../../../shared/widgets/glass.dart';
import '../../../../theme/app_gradients.dart';
import '../../../../theme/app_icons.dart';
import '../../../../theme/app_text.dart';
import '../../../../theme/tokens.g.dart';

/// A property-type category. `typeAr == null` means "all".
class Category {
  const Category(this.label, this.icon, this.imageUrl, this.typeAr);
  final String label;
  final IconData icon;
  final String? imageUrl;
  final String? typeAr;
}

const _base = '?w=120&h=120&fit=crop&auto=format';

/// Decorative photos for the seeded types (visual continuity). Types the admin
/// adds later simply fall back to their icon — no broken images.
const _imageForSlug = <String, String>{
  'apartment': 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c',
  'house': 'https://images.unsplash.com/photo-1568605114967-8130f3a36994',
  'villa': 'https://images.unsplash.com/photo-1500382017468-9049fed747ef',
  'land': 'https://images.unsplash.com/photo-1441986300917-64674bd600d8',
  'shop': 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267',
};

/// Material-Symbols icon per known slug; unknown slugs get a neutral default.
IconData _iconForSlug(String slug) => switch (slug) {
  'apartment' => AppIcons.catApartment,
  'house' => AppIcons.catHouse,
  'villa' => AppIcons.catVilla,
  'land' => AppIcons.catLand,
  'shop' => AppIcons.catShop,
  'building' => Symbols.apartment,
  'office' => Symbols.home_work,
  _ => Symbols.home_work,
};

/// Horizontally scrollable category chips, driven by the admin-managed taxonomy
/// (with a bundled fallback so it renders instantly / offline).
class CategorySelector extends ConsumerWidget {
  const CategorySelector({
    super.key,
    required this.selectedType,
    required this.onSelected,
  });

  final String? selectedType;
  final ValueChanged<String?> onSelected;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final types = taxonomyOrFallback(ref).propertyTypes;
    final categories = <Category>[
      Category(
        l.categoryAll,
        AppIcons.catAll,
        'https://images.unsplash.com/photo-1512917774080-9991f1c4c750$_base',
        null,
      ),
      for (final t in types)
        Category(
          t.labelAr,
          _iconForSlug(t.slug),
          _imageForSlug[t.slug] == null
              ? null
              : '${_imageForSlug[t.slug]}$_base',
          t.labelAr,
        ),
    ];

    return SizedBox(
      height: 38,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: Tokens.sLg),
        itemCount: categories.length,
        separatorBuilder: (_, _) => const SizedBox(width: Tokens.sSm),
        itemBuilder: (context, i) {
          final c = categories[i];
          return _Chip(
            category: c,
            selected: c.typeAr == selectedType,
            onTap: () => onSelected(c.typeAr),
          );
        },
      ),
    );
  }
}

class _Chip extends StatelessWidget {
  const _Chip({required this.category, required this.selected, this.onTap});

  final Category category;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    // Selected = the dashboard's gradient pill with white text.
    final row = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        _thumb(),
        const SizedBox(width: Tokens.sXs + 2),
        Text(
          category.label,
          style: AppText.caption.copyWith(
            color: selected ? Colors.white : Tokens.ink,
            fontWeight: FontWeight.w600,
          ),
        ),
      ],
    );
    const pad = EdgeInsetsDirectional.fromSTEB(4, 4, Tokens.sMd, 4);
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: selected
          ? Container(
              padding: pad,
              decoration: BoxDecoration(
                gradient: AppGradients.primary,
                borderRadius: BorderRadius.circular(Tokens.radiusFull),
              ),
              child: row,
            )
          : GlassSurface(padding: pad, child: row),
    );
  }

  Widget _thumb() {
    final iconThumb = Container(
      width: 28,
      height: 28,
      decoration: BoxDecoration(
        color: selected ? Colors.white : Tokens.petrol.withValues(alpha: 0.10),
        shape: BoxShape.circle,
      ),
      alignment: Alignment.center,
      child: Icon(category.icon, size: 15, color: Tokens.petrol),
    );
    if (category.imageUrl == null) return iconThumb;
    return ClipOval(
      child: SizedBox(
        width: 28,
        height: 28,
        child: Image.network(
          category.imageUrl!,
          fit: BoxFit.cover,
          loadingBuilder: (context, child, progress) =>
              progress == null ? child : Container(color: Tokens.line),
          errorBuilder: (context, _, _) => iconThumb,
        ),
      ),
    );
  }
}
