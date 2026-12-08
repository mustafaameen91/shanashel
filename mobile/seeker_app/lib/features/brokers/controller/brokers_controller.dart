import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/brokers_repository.dart';
import '../domain/broker.dart';

/// Search-as-you-type over brokers (name or agency), API-backed.
class BrokersController extends AsyncNotifier<List<Broker>> {
  String _query = '';

  @override
  Future<List<Broker>> build() =>
      ref.read(brokersRepositoryProvider).list(query: _query);

  Future<void> search(String query) async {
    _query = query;
    state = const AsyncValue.loading();
    state = await AsyncValue.guard(
      () => ref.read(brokersRepositoryProvider).list(query: _query),
    );
  }
}

final brokersProvider = AsyncNotifierProvider<BrokersController, List<Broker>>(
  BrokersController.new,
);

/// A broker profile + their listings, fetched by id.
final brokerDetailProvider = FutureProvider.family<BrokerDetail, String>(
  (ref, id) => ref.watch(brokersRepositoryProvider).byId(id),
);
