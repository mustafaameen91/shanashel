import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'api.dart';

/// The admin-managed catalogue the listing form picks from, so every listing's
/// `propertyTypeAr` / `districtAr` uses a canonical value the seeker can filter
/// on. Fetched from the public endpoint (no auth needed).
class Taxonomy {
  const Taxonomy({required this.propertyTypes, required this.districts});
  final List<String> propertyTypes; // labelAr values
  final List<String> districts; // nameAr values

  static const fallback = Taxonomy(
    propertyTypes: ['شقة', 'دار', 'فيلا', 'قطعة أرض', 'محل تجاري', 'عمارة', 'مكتب'],
    districts: [
      'المنصور',
      'الكرادة الشرقية',
      'الجادرية',
      'زيونة',
      'الأعظمية',
      'حي الجامعة',
    ],
  );
}

final taxonomyProvider = FutureProvider<Taxonomy>((ref) async {
  final data = await ref.read(apiProvider).get('/api/public/v1/taxonomy');
  final map = data as Map<String, dynamic>;
  return Taxonomy(
    propertyTypes: (map['propertyTypes'] as List)
        .map((e) => (e as Map<String, dynamic>)['labelAr'] as String)
        .toList(),
    districts: (map['districts'] as List)
        .map((e) => (e as Map<String, dynamic>)['nameAr'] as String)
        .toList(),
  );
});
