import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/auth.dart';
import 'lead.dart';

/// The agency's incoming buyer contacts (leads), newest first.
class LeadsController extends AsyncNotifier<List<Lead>> {
  @override
  Future<List<Lead>> build() async {
    ref.watch(authProvider); // re-run when auth resolves (token set)
    final token = ref.read(authProvider.notifier).token;
    if (token == null) return const [];
    final data = await ref
        .read(apiProvider)
        .get('/api/v1/agency/leads', token: token);
    return (data as List<dynamic>)
        .map((e) => Lead.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> refresh() async {
    state = const AsyncValue.loading();
    state = await AsyncValue.guard(build);
  }

  String? get _token => ref.read(authProvider.notifier).token;

  void _replace(Lead updated) {
    final current = state.asData?.value ?? const <Lead>[];
    state = AsyncData([
      for (final l in current) l.id == updated.id ? updated : l,
    ]);
  }

  /// Mark a lead handled; records response time (immutable server-side) and
  /// advances it off the entry stage.
  Future<void> markResponded(String id) async {
    final token = _token;
    if (token == null) return;
    final data = await ref
        .read(apiProvider)
        .post('/api/v1/agency/leads/$id/respond', const {}, token: token);
    _replace(Lead.fromJson(data as Map<String, dynamic>));
  }

  /// Move a lead to another pipeline stage.
  Future<void> moveToStage(String id, String stageId) async {
    final token = _token;
    if (token == null) return;
    final data = await ref.read(apiProvider).patch('/api/v1/agency/leads/$id', {
      'stageId': stageId,
    }, token: token);
    _replace(Lead.fromJson(data as Map<String, dynamic>));
  }

  /// Assign (or unassign, when [agentId] is null) a lead to an agent.
  Future<void> assignAgent(String id, String? agentId) async {
    final token = _token;
    if (token == null) return;
    final data = await ref.read(apiProvider).patch('/api/v1/agency/leads/$id', {
      'assignedAgentId': agentId,
    }, token: token);
    _replace(Lead.fromJson(data as Map<String, dynamic>));
  }

  /// Set or clear the follow-up reminder.
  Future<void> setFollowUp(String id, {String? note, DateTime? at}) async {
    final token = _token;
    if (token == null) return;
    final data = await ref.read(apiProvider).patch('/api/v1/agency/leads/$id', {
      'nextActionNote': note,
      'nextActionAt': at?.toUtc().toIso8601String(),
    }, token: token);
    _replace(Lead.fromJson(data as Map<String, dynamic>));
  }
}

final leadsProvider = AsyncNotifierProvider<LeadsController, List<Lead>>(
  LeadsController.new,
);

/// Count of not-yet-responded leads — for the nav badge.
final newLeadsCountProvider = Provider<int>(
  (ref) =>
      ref.watch(leadsProvider).asData?.value.where((l) => l.isNew).length ?? 0,
);

/// Full detail (with the note timeline) for one lead.
final leadDetailProvider = FutureProvider.family<LeadDetail, String>((
  ref,
  id,
) async {
  ref.watch(authProvider); // re-run when auth resolves (token set)
    final token = ref.read(authProvider.notifier).token;
  if (token == null) throw ApiException('no_token');
  final data = await ref
      .read(apiProvider)
      .get('/api/v1/agency/leads/$id', token: token);
  return LeadDetail.fromJson(data as Map<String, dynamic>);
});

/// A lead plus its notes timeline.
class LeadDetail {
  const LeadDetail({required this.lead, required this.notes});
  final Lead lead;
  final List<LeadNote> notes;

  factory LeadDetail.fromJson(Map<String, dynamic> j) => LeadDetail(
    lead: Lead.fromJson(j),
    notes: (j['notes'] as List<dynamic>? ?? const [])
        .map((e) => LeadNote.fromJson(e as Map<String, dynamic>))
        .toList(),
  );
}

/// Adds a note, then refreshes the detail + the board.
Future<void> addLeadNote(WidgetRef ref, String leadId, String body) async {
  final token = ref.read(authProvider.notifier).token;
  if (token == null) return;
  await ref.read(apiProvider).post('/api/v1/agency/leads/$leadId/notes', {
    'body': body,
  }, token: token);
  ref.invalidate(leadDetailProvider(leadId));
  await ref.read(leadsProvider.notifier).refresh();
}
