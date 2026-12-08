import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/authed_api.dart';
import '../../auth/controller/auth_controller.dart';
import '../domain/ticket.dart';

/// The signed-in user's support tickets, newest first.
class TicketsController extends AsyncNotifier<List<SeekerTicket>> {
  @override
  Future<List<SeekerTicket>> build() async {
    ref.watch(authControllerProvider);
    final token = ref.read(authControllerProvider.notifier).currentToken;
    if (token == null) return const [];
    final data = await ref.read(authedApiProvider).get('/tickets', token);
    return (data as List<dynamic>)
        .map((e) => SeekerTicket.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> refresh() async {
    state = const AsyncValue.loading();
    state = await AsyncValue.guard(build);
  }

  String? get _token => ref.read(authControllerProvider.notifier).currentToken;

  /// Raise a ticket. Returns true on success.
  Future<bool> create({
    required String kind,
    required String subject,
    required String body,
    String? targetType,
    String? targetId,
  }) async {
    final token = _token;
    if (token == null) return false;
    try {
      await ref.read(authedApiProvider).post('/tickets', token, {
        'kind': kind,
        'subject': subject,
        'body': body,
        'targetType': ?targetType,
        'targetId': ?targetId,
      });
      await refresh();
      return true;
    } catch (_) {
      return false;
    }
  }
}

final ticketsProvider =
    AsyncNotifierProvider<TicketsController, List<SeekerTicket>>(
      TicketsController.new,
    );
