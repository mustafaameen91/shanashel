import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';

/// A property type (نوع العقار). [labelAr] is the canonical value stored on a
/// listing's `propertyTypeAr`, so it doubles as the search filter value.
class PropertyType {
  const PropertyType({required this.slug, required this.labelAr, this.icon});
  final String slug;
  final String labelAr;
  final String? icon;

  factory PropertyType.fromJson(Map<String, dynamic> j) => PropertyType(
    slug: j['slug'] as String,
    labelAr: j['labelAr'] as String,
    icon: j['icon'] as String?,
  );
}

/// A district (منطقة). [nameAr] is the canonical value on `districtAr`.
class District {
  const District({required this.slug, required this.nameAr});
  final String slug;
  final String nameAr;

  factory District.fromJson(Map<String, dynamic> j) =>
      District(slug: j['slug'] as String, nameAr: j['nameAr'] as String);
}

class Feature {
  const Feature({required this.slug, required this.labelAr, this.icon});
  final String slug;
  final String labelAr;
  final String? icon;

  factory Feature.fromJson(Map<String, dynamic> j) => Feature(
    slug: j['slug'] as String,
    labelAr: j['labelAr'] as String,
    icon: j['icon'] as String?,
  );
}

class Taxonomy {
  const Taxonomy({
    required this.propertyTypes,
    required this.districts,
    required this.features,
  });
  final List<PropertyType> propertyTypes;
  final List<District> districts;
  final List<Feature> features;

  factory Taxonomy.fromJson(Map<String, dynamic> j) => Taxonomy(
    propertyTypes: (j['propertyTypes'] as List)
        .map((e) => PropertyType.fromJson(e as Map<String, dynamic>))
        .toList(),
    districts: (j['districts'] as List)
        .map((e) => District.fromJson(e as Map<String, dynamic>))
        .toList(),
    features: (j['features'] as List)
        .map((e) => Feature.fromJson(e as Map<String, dynamic>))
        .toList(),
  );

  /// Shown instantly while the network call is in flight, and if it fails — the
  /// UI is never empty. Mirrors the seeded catalogue; the live data overrides it.
  static const fallback = Taxonomy(
    propertyTypes: [
      PropertyType(slug: 'apartment', labelAr: 'شقة', icon: 'apartment'),
      PropertyType(slug: 'house', labelAr: 'دار', icon: 'cottage'),
      PropertyType(slug: 'villa', labelAr: 'فيلا', icon: 'villa'),
      PropertyType(slug: 'land', labelAr: 'قطعة أرض', icon: 'crop_landscape'),
      PropertyType(slug: 'shop', labelAr: 'محل تجاري', icon: 'storefront'),
    ],
    districts: [
      District(slug: 'mansour', nameAr: 'المنصور'),
      District(slug: 'karrada', nameAr: 'الكرادة الشرقية'),
      District(slug: 'jadriya', nameAr: 'الجادرية'),
      District(slug: 'zayouna', nameAr: 'زيونة'),
      District(slug: 'adhamiya', nameAr: 'الأعظمية'),
      District(slug: 'jamiaa', nameAr: 'حي الجامعة'),
    ],
    features: [],
  );
}

/// Fetches the admin-managed taxonomy once and caches it for the session. The
/// category chips and the location filter both read from this, so they always
/// reflect what the admin has published — no hardcoded lists.
final taxonomyProvider = FutureProvider<Taxonomy>((ref) async {
  final data = await ref.read(apiClientProvider).getData('/taxonomy');
  return Taxonomy.fromJson(data as Map<String, dynamic>);
});

/// The taxonomy if loaded, else the bundled fallback — convenient for widgets
/// that must render synchronously (filter chips, category rail).
Taxonomy taxonomyOrFallback(WidgetRef ref) =>
    ref.watch(taxonomyProvider).asData?.value ?? Taxonomy.fallback;
