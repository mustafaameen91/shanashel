import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/auth.dart';

class Badges {
  const Badges({
    this.unread = 0,
    this.overdueFollowups = 0,
    this.overdueLeads = 0,
    this.newLeads = 0,
    this.pendingViewings = 0,
  });
  final int unread, overdueFollowups, overdueLeads, newLeads, pendingViewings;

  factory Badges.fromJson(Map<String, dynamic> j) => Badges(
    unread: j['unread'] as int? ?? 0,
    overdueFollowups: j['overdueFollowups'] as int? ?? 0,
    overdueLeads: j['overdueLeads'] as int? ?? 0,
    newLeads: j['newLeads'] as int? ?? 0,
    pendingViewings: j['pendingViewings'] as int? ?? 0,
  );
}

/// Bell + tab counters, polled like the web bell. Keeps the last value on failure.
class BadgesController extends Notifier<Badges> {
  static const _every = Duration(seconds: 45);
  Timer? _timer;

  @override
  Badges build() {
    ref.watch(authProvider);
    _timer?.cancel();
    _timer = Timer.periodic(_every, (_) => refresh());
    ref.onDispose(() => _timer?.cancel());
    Future.microtask(refresh);
    return const Badges();
  }

  Future<void> refresh() async {
    final token = ref.read(authProvider.notifier).token;
    if (token == null) return;
    try {
      final data = await ref.read(apiProvider).get('/api/v1/agency/notifications/badges', token: token);
      state = Badges.fromJson(data as Map<String, dynamic>);
    } catch (_) {
      // shortcut: silent on poll failure (next tick retries); screens show their own errors.
    }
  }
}

final badgesProvider = NotifierProvider<BadgesController, Badges>(BadgesController.new);
