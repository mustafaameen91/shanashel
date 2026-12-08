import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/auth.dart';

class AgentNotification {
  const AgentNotification({
    required this.type,
    required this.title,
    required this.body,
    required this.createdAtMillis,
  });

  final String type; // lead | verified | rejected
  final String title;
  final String body;
  final int createdAtMillis;

  factory AgentNotification.fromJson(Map<String, dynamic> j) =>
      AgentNotification(
        type: j['type'] as String,
        title: j['title'] as String,
        body: j['body'] as String,
        createdAtMillis: j['createdAtMillis'] as int,
      );
}

class NotificationsController extends AsyncNotifier<List<AgentNotification>> {
  @override
  Future<List<AgentNotification>> build() async {
    ref.watch(authProvider); // re-run when auth resolves (token set)
    final token = ref.read(authProvider.notifier).token;
    if (token == null) return const [];
    final data = await ref
        .read(apiProvider)
        .get('/api/v1/agency/notifications', token: token);
    return (data as List<dynamic>)
        .map((e) => AgentNotification.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> refresh() async {
    state = const AsyncValue.loading();
    state = await AsyncValue.guard(() => build());
  }
}

final notificationsProvider =
    AsyncNotifierProvider<NotificationsController, List<AgentNotification>>(
      NotificationsController.new,
    );
