import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/auth.dart';
import 'badges.dart';

class AgentNotification {
  const AgentNotification({
    required this.id,
    required this.type,
    required this.rawType,
    required this.title,
    required this.body,
    required this.createdAtMillis,
    required this.isRead,
    this.entityType,
    this.entityId,
  });

  final String id;
  final String type; // lead | alert | followup | sale | transfer | viewing | listing | verified | rejected | system
  final String rawType;
  final String title;
  final String body;
  final int createdAtMillis;
  final bool isRead;
  final String? entityType;
  final String? entityId;

  AgentNotification read() => AgentNotification(
    id: id,
    type: type,
    rawType: rawType,
    title: title,
    body: body,
    createdAtMillis: createdAtMillis,
    isRead: true,
    entityType: entityType,
    entityId: entityId,
  );

  factory AgentNotification.fromJson(Map<String, dynamic> j) => AgentNotification(
    id: j['id'] as String,
    type: j['type'] as String? ?? 'system',
    rawType: j['rawType'] as String? ?? '',
    title: j['title'] as String? ?? '',
    body: j['body'] as String? ?? '',
    createdAtMillis: j['createdAtMillis'] as int,
    isRead: j['isRead'] as bool? ?? false,
    entityType: j['entityType'] as String?,
    entityId: j['entityId'] as String?,
  );
}

class NotificationsController extends AsyncNotifier<List<AgentNotification>> {
  @override
  Future<List<AgentNotification>> build() async {
    ref.watch(authProvider);
    final token = ref.read(authProvider.notifier).token;
    if (token == null) return const [];
    final data = await ref.read(apiProvider).get('/api/v1/agency/notifications?take=60', token: token);
    return (data as List).map((e) => AgentNotification.fromJson(e as Map<String, dynamic>)).toList();
  }

  Future<void> refresh() async => state = await AsyncValue.guard(build);

  Future<void> _read(Map<String, dynamic> body, bool Function(AgentNotification) which) async {
    final token = ref.read(authProvider.notifier).token;
    if (token == null) return;
    await ref.read(apiProvider).post('/api/v1/agency/notifications/read', body, token: token);
    final cur = state.asData?.value ?? const <AgentNotification>[];
    state = AsyncData([for (final n in cur) which(n) ? n.read() : n]);
    await ref.read(badgesProvider.notifier).refresh();
  }

  Future<void> markRead(String id) => _read({'ids': [id]}, (n) => n.id == id);
  Future<void> markAllRead() => _read({'all': true}, (_) => true);
}

final notificationsProvider = AsyncNotifierProvider<NotificationsController, List<AgentNotification>>(
  NotificationsController.new,
);
