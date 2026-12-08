import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';

/// An admin-managed promotional banner on the home feed.
class HomeBanner {
  const HomeBanner({
    required this.id,
    required this.titleAr,
    required this.imageUrl,
    required this.linkType,
    this.subtitleAr,
    this.linkValue,
  });

  final String id;
  final String titleAr;
  final String? subtitleAr;
  final String imageUrl;
  final String linkType; // none | listing | url
  final String? linkValue;

  factory HomeBanner.fromJson(Map<String, dynamic> j) => HomeBanner(
    id: j['id'] as String,
    titleAr: j['titleAr'] as String,
    subtitleAr: j['subtitleAr'] as String?,
    imageUrl: j['imageUrl'] as String,
    linkType: (j['linkType'] as String?) ?? 'none',
    linkValue: j['linkValue'] as String?,
  );
}

/// Active banners for the home feed. Empty on any failure — the carousel then
/// renders nothing, so the home is never broken by a banner problem.
final bannersProvider = FutureProvider<List<HomeBanner>>((ref) async {
  try {
    final data = await ref.read(apiClientProvider).getData('/banners') as List;
    return data
        .map((e) => HomeBanner.fromJson(e as Map<String, dynamic>))
        .toList();
  } catch (_) {
    return const <HomeBanner>[];
  }
});
