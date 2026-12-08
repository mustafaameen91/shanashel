import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/developers_repository.dart';
import '../domain/developer.dart';

/// Search-as-you-type over developers (name or tagline), API-backed.
class DevelopersController extends AsyncNotifier<List<Developer>> {
  String _query = '';

  @override
  Future<List<Developer>> build() =>
      ref.read(developersRepositoryProvider).list(query: _query);

  Future<void> search(String query) async {
    _query = query;
    state = const AsyncValue.loading();
    state = await AsyncValue.guard(
      () => ref.read(developersRepositoryProvider).list(query: _query),
    );
  }
}

final developersProvider =
    AsyncNotifierProvider<DevelopersController, List<Developer>>(
      DevelopersController.new,
    );

/// A developer profile + projects + listings, fetched by id.
final developerDetailProvider = FutureProvider.family<DeveloperDetail, String>(
  (ref, id) => ref.watch(developersRepositoryProvider).byId(id),
);
