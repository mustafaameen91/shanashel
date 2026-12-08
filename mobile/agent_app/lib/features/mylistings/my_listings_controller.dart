import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/auth.dart';
import 'agency_listing.dart';

/// The agency's listings, managed from the field.
class MyListingsController extends AsyncNotifier<List<AgencyListing>> {
  @override
  Future<List<AgencyListing>> build() async {
    ref.watch(authProvider); // re-run when auth resolves (token set)
    final token = ref.read(authProvider.notifier).token;
    if (token == null) return const [];
    final data = await ref
        .read(apiProvider)
        .get('/api/v1/agency/listings', token: token);
    return (data as List<dynamic>)
        .map((e) => AgencyListing.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> refresh() async {
    state = const AsyncValue.loading();
    state = await AsyncValue.guard(() => build());
  }

  String get _token => ref.read(authProvider.notifier).token!;

  /// Upload a photo file, returning its stored URL.
  Future<String> uploadPhoto(File file) =>
      ref.read(apiProvider).uploadPhoto('/api/v1/agency/media', _token, file);

  /// Create (id == null) or update a listing, then refresh.
  Future<void> save(Map<String, dynamic> payload, {String? id}) async {
    final api = ref.read(apiProvider);
    if (id == null) {
      await api.post('/api/v1/agency/listings', payload, token: _token);
    } else {
      await api.patch('/api/v1/agency/listings/$id', payload, token: _token);
    }
    await refresh();
  }

  Future<void> setStatus(String id, String status) async {
    await ref.read(apiProvider).patch('/api/v1/agency/listings/$id', {
      'status': status,
    }, token: _token);
    await refresh();
  }

  /// "تأكيد التوفّر": refresh availability (revives an expired listing).
  Future<void> confirmAvailable(String id) async {
    await ref
        .read(apiProvider)
        .post(
          '/api/v1/agency/listings/$id/confirm-available',
          const {},
          token: _token,
        );
    await refresh();
  }

  Future<void> remove(String id) async {
    await ref.read(apiProvider).delete('/api/v1/agency/listings/$id', _token);
    await refresh();
  }
}

final myListingsProvider =
    AsyncNotifierProvider<MyListingsController, List<AgencyListing>>(
      MyListingsController.new,
    );
