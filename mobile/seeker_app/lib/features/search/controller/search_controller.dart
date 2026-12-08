import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../shared/models/listing.dart';
import '../data/search_repository.dart';
import 'filters_controller.dart';

/// The controller for the Search/Home screen (per-screen isolation).
/// A Riverpod [AsyncNotifier] IS the screen's controller: it owns the async
/// results and the logic (keyword + category) that mutates them. The widget
/// only watches it.
class SearchController extends AsyncNotifier<List<Listing>> {
  String _keyword = '';
  String? _categoryTypeAr; // null = all

  String get keyword => _keyword;
  String? get selectedCategory => _categoryTypeAr;

  @override
  Future<List<Listing>> build() {
    // Re-run automatically whenever the filters change.
    ref.watch(searchFiltersProvider);
    return _load();
  }

  Future<List<Listing>> _load() => ref
      .read(searchRepositoryProvider)
      .search(
        keyword: _keyword,
        categoryTypeAr: _categoryTypeAr,
        filters: ref.read(searchFiltersProvider),
      );

  Future<void> setKeyword(String value) async {
    _keyword = value;
    await _reload();
  }

  Future<void> setCategory(String? typeAr) async {
    _categoryTypeAr = typeAr;
    await _reload();
  }

  Future<void> refresh() => _reload();

  Future<void> _reload() async {
    state = const AsyncValue.loading();
    state = await AsyncValue.guard(_load);
  }
}

final searchControllerProvider =
    AsyncNotifierProvider<SearchController, List<Listing>>(
      SearchController.new,
    );
