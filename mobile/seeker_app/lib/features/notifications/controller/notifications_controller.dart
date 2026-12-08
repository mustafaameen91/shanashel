import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/network/authed_api.dart';
import '../../auth/controller/auth_controller.dart';
import '../domain/app_notification.dart';

/// The seeker's inbox from GET /me/notifications. Empty when signed out (or
/// offline); read state persists on the device.
class NotificationsController extends Notifier<List<AppNotification>> {
  static const _key = 'read_notifications';
  SharedPreferences? _prefs;

  @override
  List<AppNotification> build() {
    ref.listen(authControllerProvider, (_, _) => refresh());
    refresh();
    return const [];
  }

  Future<void> refresh() async {
    final token = ref.read(authControllerProvider.notifier).currentToken;
    if (token == null) {
      state = const [];
      return;
    }
    try {
      final data =
          await ref.read(authedApiProvider).get('/notifications', token)
              as List;
      _prefs ??= await SharedPreferences.getInstance();
      final readIds = _prefs!.getStringList(_key) ?? const <String>[];
      state = [
        for (final e in data)
          AppNotification.fromJson(
            e as Map<String, dynamic>,
          ).copyWith(read: readIds.contains((e)['id'])),
      ];
    } catch (_) {
      // Keep what we have; the bell simply shows no new items.
    }
  }

  void markRead(String id) {
    state = [for (final n in state) n.id == id ? n.copyWith(read: true) : n];
    _persist();
  }

  void markAllRead() {
    state = [for (final n in state) n.copyWith(read: true)];
    _persist();
  }

  Future<void> _persist() async {
    _prefs ??= await SharedPreferences.getInstance();
    final readIds = {
      ...?_prefs!.getStringList(_key),
      for (final n in state)
        if (n.read) n.id,
    }.toList();
    await _prefs!.setStringList(_key, readIds);
  }
}

final notificationsProvider =
    NotifierProvider<NotificationsController, List<AppNotification>>(
      NotificationsController.new,
    );

/// Number of unread notifications — drives the bell badge.
final unreadNotificationsProvider = Provider<int>(
  (ref) => ref.watch(notificationsProvider).where((n) => !n.read).length,
);
