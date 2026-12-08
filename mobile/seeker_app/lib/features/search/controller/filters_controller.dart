import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../domain/search_filters.dart';

/// Holds the active search filters. The search controller watches this to
/// reload; the home badge and the filters sheet read/write it.
class SearchFiltersController extends Notifier<SearchFilters> {
  @override
  SearchFilters build() => const SearchFilters();

  void apply(SearchFilters filters) => state = filters;

  void reset() => state = const SearchFilters();
}

final searchFiltersProvider =
    NotifierProvider<SearchFiltersController, SearchFilters>(
      SearchFiltersController.new,
    );
