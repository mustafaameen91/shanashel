import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../data/mock_notifications.dart';
import '../domain/app_notification.dart';

/// The seeker's notification inbox. Seeded from mock data; read state persists
/// across launches. Replaced by the push provider later.
class NotificationsController extends Notifier<List<AppNotification>> {
  static const _key = 'read_notifications';
  SharedPreferences? _prefs;

  @override
  List<AppNotification> build() {
    _load();
    return kMockNotifications;
  }

  Future<void> _load() async {
    _prefs = await SharedPreferences.getInstance();
    final readIds = _prefs!.getStringList(_key) ?? const <String>[];
    if (readIds.isEmpty) return;
    state = [
      for (final n in state)
        n.read || readIds.contains(n.id) ? n.copyWith(read: true) : n,
    ];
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
    final readIds = [
      for (final n in state)
        if (n.read) n.id,
    ];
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
