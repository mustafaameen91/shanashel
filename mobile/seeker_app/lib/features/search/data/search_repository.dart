import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../shared/models/listing.dart';
import '../domain/search_filters.dart';

/// Data source for search — now backed by the public API (`/api/public/v1`).
/// The screen and controller are unchanged: they depend on this interface, not
/// on where the data comes from.
class SearchRepository {
  const SearchRepository(this._api);

  final ApiClient _api;

  Future<List<Listing>> search({
    String? keyword,
    String? categoryTypeAr,
    SearchFilters filters = const SearchFilters(),
  }) async {
    final query = <String, String>{'sort': filters.sort.name};

    final q = keyword?.trim();
    if (q != null && q.isNotEmpty) query['q'] = q;
    if (categoryTypeAr != null && categoryTypeAr.isNotEmpty) {
      query['type'] = categoryTypeAr;
    }
    if (filters.purpose != null) {
      query['purpose'] = filters.purpose == Purpose.sale ? 'sale' : 'rent';
    }
    if (filters.districts.isNotEmpty) {
      query['districts'] = filters.districts.join(',');
    }
    if (filters.minBeds != null) query['minBeds'] = '${filters.minBeds}';
    if (filters.minBaths != null) query['minBaths'] = '${filters.minBaths}';
    if (filters.priceMin != null) {
      query['priceMin'] = '${filters.priceMin!.toInt()}';
    }
    if (filters.priceMax != null) {
      query['priceMax'] = '${filters.priceMax!.toInt()}';
    }
    if (filters.verifiedOnly) query['verified'] = 'true';

    final data = await _api.getData('/listings', query: query) as List<dynamic>;
    return data
        .map((e) => Listing.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// Public listings among [joinedIds] (comma-separated).
  Future<List<Listing>> byIds(String joinedIds) async {
    final data =
        await _api.getData(
              '/listings',
              query: {'ids': joinedIds, 'limit': '100'},
            )
            as List<dynamic>;
    return data
        .map((e) => Listing.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  /// Fetch a single listing by id (used for deep links without a passed object).
  Future<Listing> byId(String id) async {
    final data = await _api.getData('/listings/$id') as Map<String, dynamic>;
    return Listing.fromJson(data);
  }
}

final searchRepositoryProvider = Provider<SearchRepository>(
  (ref) => SearchRepository(ref.watch(apiClientProvider)),
);

/// One listing by id, always fresh from the API (the detail endpoint carries
/// the richer agency block). Used by the detail screen and deep links.
final listingDetailProvider = FutureProvider.autoDispose
    .family<Listing, String>(
      (ref, id) => ref.watch(searchRepositoryProvider).byId(id),
    );

/// Resolves saved / enquired listing ids in one request. The key is the
/// comma-joined ids (a stable family key); off-market listings drop out.
final listingsByIdsProvider = FutureProvider.autoDispose
    .family<List<Listing>, String>((ref, joinedIds) async {
      if (joinedIds.isEmpty) return const <Listing>[];
      return ref.watch(searchRepositoryProvider).byIds(joinedIds);
    });
