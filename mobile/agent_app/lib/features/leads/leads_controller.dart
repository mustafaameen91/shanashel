import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/auth.dart';
import '../board/board_controller.dart';
import '../followups/followups_controller.dart';
import '../notifications/badges.dart';
import '../clients/clients_controller.dart';
import 'lead.dart';

String? _token(Ref ref) {
  ref.watch(authProvider);
  return ref.read(authProvider.notifier).token;
}

/// Every lead the caller may see (agents: own, own track; managers: team), newest first.
final leadsProvider = FutureProvider<List<Lead>>((ref) async {
  final token = _token(ref);
  if (token == null) return const [];
  final data = await ref.read(apiProvider).get('/api/v1/agency/leads', token: token);
  return (data as List).map((e) => Lead.fromJson(e as Map<String, dynamic>)).toList();
});

class PendingTransfer {
  const PendingTransfer({required this.id, required this.toName, required this.canCancel});
  final String id;
  final String toName;
  final bool canCancel;

  static PendingTransfer? fromJson(Map<String, dynamic>? j) => j == null
      ? null
      : PendingTransfer(id: j['id'] as String, toName: j['toName'] as String? ?? '', canCancel: j['canCancel'] as bool? ?? false);
}

/// A lead plus its timeline and pending transfer.
class LeadDetail {
  const LeadDetail({required this.lead, required this.timeline, this.pendingTransfer});
  final Lead lead;
  final List<Activity> timeline;
  final PendingTransfer? pendingTransfer;

  factory LeadDetail.fromJson(Map<String, dynamic> j) => LeadDetail(
    lead: Lead.fromJson(j),
    timeline: (j['notes'] as List? ?? const []).map((e) => Activity.fromJson(e as Map<String, dynamic>)).toList(),
    pendingTransfer: PendingTransfer.fromJson(j['pendingTransfer'] as Map<String, dynamic>?),
  );

  List<Activity> get openFollowUps =>
      timeline.where((a) => a.isFollowUp && !a.isDone).toList()..sort((a, b) => a.dueAtMillis!.compareTo(b.dueAtMillis!));
}

final leadDetailProvider = FutureProvider.autoDispose.family<LeadDetail, String>((ref, id) async {
  final token = _token(ref);
  if (token == null) throw ApiException('unauthorized');
  return LeadDetail.fromJson(await ref.read(apiProvider).get('/api/v1/agency/leads/$id', token: token) as Map<String, dynamic>);
});

class ProjectRef {
  const ProjectRef({required this.id, required this.name, required this.district});
  final String id, name, district;
}

/// Active projects (the lead project picker; project is required on the web).
final projectsProvider = FutureProvider<List<ProjectRef>>((ref) async {
  final token = _token(ref);
  if (token == null) return const [];
  final data = await ref.read(apiProvider).get('/api/v1/agency/projects', token: token);
  return (data as List)
      .map((e) => e as Map<String, dynamic>)
      .map((j) => ProjectRef(id: j['id'] as String, name: j['nameAr'] as String, district: j['districtAr'] as String? ?? ''))
      .toList();
});

/// Lead writes. Each returns the server payload; callers wrap in `guarded` for Arabic errors.
class LeadApi {
  LeadApi(WidgetRef ref) : _read = ref.read, _invalidate = ref.invalidate;

  /// For callbacks that may outlive the widget (e.g. a snackbar "undo").
  LeadApi.of(BuildContext context) : this._container(ProviderScope.containerOf(context, listen: false));
  LeadApi._container(ProviderContainer c) : _read = c.read, _invalidate = c.invalidate;

  final T Function<T>(ProviderListenable<T>) _read;
  final void Function(ProviderOrFamily) _invalidate;

  Api get _api => _read(apiProvider);
  String get _t => _read(authProvider.notifier).token ?? '';

  /// After any CRM write: everything that shows leads re-fetches (kept data stays on screen meanwhile).
  void refreshAll([String? leadId]) {
    _invalidate(leadsProvider);
    _invalidate(boardProvider);
    _invalidate(followupsProvider);
    _invalidate(clientDetailProvider);
    if (leadId != null) _invalidate(leadDetailProvider(leadId));
    _read(badgesProvider.notifier).refresh();
  }

  /// One-off read (e.g. the board needs the lead's agent before a transfer).
  Future<LeadDetail> fetch(String leadId) async =>
      LeadDetail.fromJson(await _api.get('/api/v1/agency/leads/$leadId', token: _t) as Map<String, dynamic>);

  /// The one stage-move path. Returns the draft sale id when a SALE lead was won.
  Future<String?> move(String leadId, String stageId, {String? lostReason}) async {
    final r = await _api.post('/api/v1/agency/leads/$leadId/move', {
      'stageId': stageId,
      'lostReason': ?lostReason,
    }, token: _t) as Map<String, dynamic>;
    refreshAll(leadId);
    return r['draftSaleId'] as String?;
  }

  Future<void> patch(String leadId, Map<String, dynamic> body) async {
    await _api.patch('/api/v1/agency/leads/$leadId', body, token: _t);
    refreshAll(leadId);
  }

  Future<void> respond(String leadId) async {
    await _api.post('/api/v1/agency/leads/$leadId/respond', const {}, token: _t);
    refreshAll(leadId);
  }

  Future<void> addActivity({String? leadId, String? clientId, required String type, required String body, DateTime? dueAt}) async {
    await _api.post('/api/v1/agency/activities', {
      'leadId': ?leadId,
      'clientId': ?clientId,
      'type': type,
      'body': body,
      'dueAt': ?dueAt?.toUtc().toIso8601String(),
    }, token: _t);
    refreshAll(leadId);
  }

  Future<void> setFollowUpDone(String activityId, bool done, {String? leadId}) async {
    await _api.patch('/api/v1/agency/activities/$activityId', {'isDone': done}, token: _t);
    refreshAll(leadId);
  }

  Future<void> reschedule(String activityId, DateTime when, {String? leadId}) async {
    await _api.patch('/api/v1/agency/activities/$activityId', {'dueAt': when.toUtc().toIso8601String()}, token: _t);
    refreshAll(leadId);
  }

  Future<String> requestTransfer(String leadId, String toUserId, String? note) async {
    final r = await _api.post('/api/v1/agency/leads/$leadId/transfer', {
      'toUserId': toUserId,
      if (note != null && note.isNotEmpty) 'note': note,
    }, token: _t) as Map<String, dynamic>;
    refreshAll(leadId);
    return r['message'] as String? ?? 'أُرسل طلب التحويل للإدارة';
  }

  Future<void> transferDecision(String transferId, String action, {String? note, String? leadId}) async {
    await _api.post('/api/v1/agency/transfers/$transferId/$action', {
      if (note != null && note.isNotEmpty) 'note': note,
    }, token: _t);
    refreshAll(leadId);
  }
}
