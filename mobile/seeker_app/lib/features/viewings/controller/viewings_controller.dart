import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/authed_api.dart';
import '../../auth/controller/auth_controller.dart';
import '../domain/viewing.dart';

/// The signed-in buyer's viewing requests, soonest first. Empty when anonymous.
class ViewingsController extends AsyncNotifier<List<SeekerViewing>> {
  @override
  Future<List<SeekerViewing>> build() async {
    // Rebuild whenever auth changes (sign in / out).
    ref.watch(authControllerProvider);
    final token = ref.read(authControllerProvider.notifier).currentToken;
    if (token == null) return const [];
    final data = await ref.read(authedApiProvider).get('/viewings', token);
    return (data as List<dynamic>)
        .map((e) => SeekerViewing.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> refresh() async {
    state = const AsyncValue.loading();
    state = await AsyncValue.guard(build);
  }

  String? get _token => ref.read(authControllerProvider.notifier).currentToken;

  /// Book a viewing. Returns true on success.
  Future<bool> request(String listingId, DateTime when, String? note) async {
    final token = _token;
    if (token == null) return false;
    try {
      await ref.read(authedApiProvider).post('/viewings', token, {
        'listingId': listingId,
        'requestedAt': when.toUtc().toIso8601String(),
        if (note != null && note.isNotEmpty) 'note': note,
      });
      await refresh();
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<void> cancel(String id) async {
    final token = _token;
    if (token == null) return;
    await ref
        .read(authedApiProvider)
        .post('/viewings/$id/cancel', token, const {});
    await refresh();
  }
}

final viewingsProvider =
    AsyncNotifierProvider<ViewingsController, List<SeekerViewing>>(
      ViewingsController.new,
    );
