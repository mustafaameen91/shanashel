import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../shared/models/listing.dart';
import '../domain/broker.dart';

/// A broker profile plus the listings they present.
class BrokerDetail {
  const BrokerDetail({required this.broker, required this.listings});
  final Broker broker;
  final List<Listing> listings;
}

class BrokersRepository {
  const BrokersRepository(this._api);
  final ApiClient _api;

  Future<List<Broker>> list({String? query}) async {
    final q = query?.trim();
    final data =
        await _api.getData(
              '/brokers',
              query: (q != null && q.isNotEmpty) ? {'q': q} : null,
            )
            as List<dynamic>;
    return data.map((e) => Broker.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<BrokerDetail> byId(String id) async {
    final data = await _api.getData('/brokers/$id') as Map<String, dynamic>;
    // `properties` is the array; `listings` on the broker itself is the count.
    final listings = (data['properties'] as List<dynamic>)
        .map((e) => Listing.fromJson(e as Map<String, dynamic>))
        .toList();
    return BrokerDetail(broker: Broker.fromJson(data), listings: listings);
  }
}

final brokersRepositoryProvider = Provider<BrokersRepository>(
  (ref) => BrokersRepository(ref.watch(apiClientProvider)),
);
