import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/auth.dart';

/// A staff member of the agency (for lead assignment).
class AgencyAgent {
  const AgencyAgent({required this.id, required this.name, required this.role});
  final String id;
  final String? name;
  final String role; // agency_owner | agency_agent

  bool get isOwner => role == 'agency_owner';

  factory AgencyAgent.fromJson(Map<String, dynamic> j) => AgencyAgent(
    id: j['id'] as String,
    name: j['name'] as String?,
    role: j['role'] as String,
  );
}

/// The agency's staff, for assignment pickers.
final agentsProvider = FutureProvider<List<AgencyAgent>>((ref) async {
  ref.watch(authProvider); // re-run when auth resolves (token set)
    final token = ref.read(authProvider.notifier).token;
  if (token == null) return const [];
  final data = await ref
      .read(apiProvider)
      .get('/api/v1/agency/agents', token: token);
  return (data as List<dynamic>)
      .map((e) => AgencyAgent.fromJson(e as Map<String, dynamic>))
      .toList();
});
