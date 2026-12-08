import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/auth.dart';
import '../clients/clients_controller.dart';
import '../notifications/badges.dart';
import 'viewing.dart';

/// The agency's viewing requests (معاينات), soonest first.
class ViewingsController extends AsyncNotifier<List<Viewing>> {
  @override
  Future<List<Viewing>> build() async {
    ref.watch(authProvider); // re-run when auth resolves (token set)
    final token = ref.read(authProvider.notifier).token;
    if (token == null) return const [];
    final data = await ref
        .read(apiProvider)
        .get('/api/v1/agency/viewings', token: token);
    return (data as List<dynamic>)
        .map((e) => Viewing.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> refresh() async => state = await AsyncValue.guard(build);

  String? get _token => ref.read(authProvider.notifier).token;

  Future<void> _patch(String id, Map<String, dynamic> body) async {
    final token = _token;
    if (token == null) return;
    final data = await ref
        .read(apiProvider)
        .patch('/api/v1/agency/viewings/$id', body, token: token);
    final updated = Viewing.fromJson(data as Map<String, dynamic>);
    final cur = state.asData?.value ?? const <Viewing>[];
    state = AsyncData([for (final v in cur) v.id == id ? updated : v]);
    ref.invalidate(clientDetailProvider);
    await ref.read(badgesProvider.notifier).refresh();
  }

  Future<void> confirm(String id) => _patch(id, {'status': 'confirmed'});

  Future<void> reschedule(String id, DateTime when, String? note) =>
      _patch(id, {
        'status': 'rescheduled',
        'requestedAt': when.toUtc().toIso8601String(),
        'agencyNote': note,
      });

  Future<void> reject(String id, String? note) =>
      _patch(id, {'status': 'rejected', 'agencyNote': note});

  Future<void> complete(String id, String? outcome) =>
      _patch(id, {'status': 'completed', 'outcome': outcome});

  Future<void> noShow(String id) => _patch(id, {'status': 'no_show'});
}

final viewingsProvider =
    AsyncNotifierProvider<ViewingsController, List<Viewing>>(
      ViewingsController.new,
    );

/// New (unhandled) viewing requests — for the nav badge.
final pendingViewingsCountProvider = Provider<int>(
  (ref) =>
      ref
          .watch(viewingsProvider)
          .asData
          ?.value
          .where((v) => v.isPending)
          .length ??
      0,
);
