import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/api_client.dart';
import '../../core/network/authed_api.dart';
import '../../shared/models/listing.dart';
import '../auth/controller/auth_controller.dart';

/// "عقارات مشابهة" for a listing detail — scored server-side by type, district,
/// purpose and price proximity. Empty on failure (section just hides).
final similarProvider = FutureProvider.family<List<Listing>, String>((
  ref,
  id,
) async {
  try {
    final data =
        await ref.read(apiClientProvider).getData('/listings/$id/similar')
            as List;
    return data
        .map((e) => Listing.fromJson(e as Map<String, dynamic>))
        .toList();
  } catch (_) {
    return const <Listing>[];
  }
});

/// "مختارة لك" — a personalized feed derived from the signed-in user's
/// favourites. Empty when signed out or when the user has no favourites yet
/// (the home then shows the normal featured feed).
final recommendedProvider = FutureProvider<List<Listing>>((ref) async {
  final auth = ref.watch(authControllerProvider);
  if (auth.asData?.value == null) return const [];
  final token = ref.read(authControllerProvider.notifier).currentToken;
  if (token == null) return const [];
  try {
    final data =
        await ref.read(authedApiProvider).get('/recommended', token) as List;
    return data
        .map((e) => Listing.fromJson(e as Map<String, dynamic>))
        .toList();
  } catch (_) {
    return const <Listing>[];
  }
});
