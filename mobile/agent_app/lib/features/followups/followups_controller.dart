import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/auth.dart';
import '../leads/lead.dart';

class FollowUpItem {
  const FollowUpItem({required this.activity, this.client, this.leadId, this.track, this.projectName});
  final Activity activity;
  final ClientRef? client;
  final String? leadId;
  final String? track;
  final String? projectName;

  factory FollowUpItem.fromJson(Map<String, dynamic> j) {
    final lead = j['lead'] as Map<String, dynamic>?;
    final c = j['client'] as Map<String, dynamic>?;
    return FollowUpItem(
      activity: Activity.fromJson(j),
      client: c == null ? null : ClientRef.fromJson(c),
      leadId: lead?['id'] as String?,
      track: lead?['track'] as String?,
      projectName: (lead?['project'] as Map<String, dynamic>?)?['nameAr'] as String?,
    );
  }
}

class FollowUps {
  const FollowUps({required this.overdue, required this.today, required this.upcoming});
  final List<FollowUpItem> overdue, today, upcoming;
}

List<FollowUpItem> _list(dynamic v) => (v as List).map((e) => FollowUpItem.fromJson(e as Map<String, dynamic>)).toList();

/// Open follow-ups: "mine" for everyone, "team" for managers (web /app/followups).
final followupsProvider = FutureProvider.family<FollowUps, String>((ref, scope) async {
  ref.watch(authProvider);
  final token = ref.read(authProvider.notifier).token;
  if (token == null) return const FollowUps(overdue: [], today: [], upcoming: []);
  final j = await ref.read(apiProvider).get('/api/v1/agency/followups?scope=$scope', token: token) as Map<String, dynamic>;
  return FollowUps(overdue: _list(j['overdue']), today: _list(j['today']), upcoming: _list(j['upcoming']));
});
