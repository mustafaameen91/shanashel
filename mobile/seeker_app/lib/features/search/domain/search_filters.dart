import '../../../shared/models/listing.dart';

/// Result ordering for the feed.
enum SortOption { relevance, newest, priceAsc, priceDesc }

/// The active search filters. Immutable; the sheet edits a copy and applies it.
/// Only fields the [Listing] model can support are here (furnishing/amenities/
/// completion live on the detail record, not the feed, so they're deferred).
class SearchFilters {
  const SearchFilters({
    this.purpose,
    this.districts = const {},
    this.minBeds,
    this.minBaths,
    this.priceMin,
    this.priceMax,
    this.verifiedOnly = false,
    this.sort = SortOption.relevance,
  });

  final Purpose? purpose; // null = any
  final Set<String> districts; // empty = any
  final int? minBeds;
  final int? minBaths;
  final num? priceMin;
  final num? priceMax;
  final bool verifiedOnly;
  final SortOption sort;

  /// Number of active constraints — drives the badge on the filter button.
  /// (Sort is not counted; it always has a value.)
  int get activeCount {
    var n = 0;
    if (purpose != null) n++;
    if (districts.isNotEmpty) n++;
    if (minBeds != null) n++;
    if (minBaths != null) n++;
    if (priceMin != null || priceMax != null) n++;
    if (verifiedOnly) n++;
    return n;
  }

  SearchFilters copyWith({
    Purpose? purpose,
    bool clearPurpose = false,
    Set<String>? districts,
    int? minBeds,
    bool clearMinBeds = false,
    int? minBaths,
    bool clearMinBaths = false,
    num? priceMin,
    bool clearPriceMin = false,
    num? priceMax,
    bool clearPriceMax = false,
    bool? verifiedOnly,
    SortOption? sort,
  }) {
    return SearchFilters(
      purpose: clearPurpose ? null : (purpose ?? this.purpose),
      districts: districts ?? this.districts,
      minBeds: clearMinBeds ? null : (minBeds ?? this.minBeds),
      minBaths: clearMinBaths ? null : (minBaths ?? this.minBaths),
      priceMin: clearPriceMin ? null : (priceMin ?? this.priceMin),
      priceMax: clearPriceMax ? null : (priceMax ?? this.priceMax),
      verifiedOnly: verifiedOnly ?? this.verifiedOnly,
      sort: sort ?? this.sort,
    );
  }
}
