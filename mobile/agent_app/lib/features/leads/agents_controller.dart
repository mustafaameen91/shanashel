import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/auth.dart';

/// A staff member who can own leads.
class AgencyAgent {
  const AgencyAgent({required this.id, required this.name, required this.roleRaw});
  final String id;
  final String? name;
  final String roleRaw;

  String get roleLabel => switch (roleRaw) {
    'AGENCY_OWNER' => 'المالك',
    'MANAGER' => 'مدير',
    'RENTAL_AGENT' => 'وكيل إيجار',
    _ => 'وكيل مبيعات',
  };

  factory AgencyAgent.fromJson(Map<String, dynamic> j) =>
      AgencyAgent(id: j['id'] as String, name: j['name'] as String?, roleRaw: j['roleRaw'] as String? ?? 'AGENT');
}

/// Staff who can work a track (assignment and transfer pickers).
final agentsProvider = FutureProvider.family<List<AgencyAgent>, String>((ref, track) async {
  ref.watch(authProvider);
  final token = ref.read(authProvider.notifier).token;
  if (token == null) return const [];
  final data = await ref.read(apiProvider).get('/api/v1/agency/agents?track=$track', token: token);
  return (data as List).map((e) => AgencyAgent.fromJson(e as Map<String, dynamic>)).toList();
});
