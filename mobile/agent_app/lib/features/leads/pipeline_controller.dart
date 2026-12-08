import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/auth.dart';
import 'lead_stage.dart';

/// One track's pipeline stages (ordered). Managers edit them; errors are rethrown
/// as ApiException so the screen can show the server's Arabic 409 message.
class PipelineController extends FamilyAsyncNotifier<List<LeadStage>, String> {
  @override
  Future<List<LeadStage>> build(String track) async {
    ref.watch(authProvider);
    final token = ref.read(authProvider.notifier).token;
    if (token == null) return const [];
    final data = await ref.read(apiProvider).get('/api/v1/agency/pipeline?track=$track', token: token);
    return (data as List).map((e) => LeadStage.fromJson(e as Map<String, dynamic>)).toList();
  }

  String get _token => ref.read(authProvider.notifier).token ?? '';
  Api get _api => ref.read(apiProvider);

  Future<void> _reload() async => state = await AsyncValue.guard(() => build(arg));

  Future<void> addStage(String name, String? colorHex) async {
    await _api.post('/api/v1/agency/pipeline', {'name': name, 'color': ?colorHex, 'track': arg}, token: _token);
    await _reload();
  }

  Future<void> updateStage(String id, {String? name, String? colorHex}) async {
    await _api.patch('/api/v1/agency/pipeline/$id', {'name': ?name, 'color': ?colorHex}, token: _token);
    await _reload();
  }

  Future<void> reorder(List<String> orderedIds) async {
    try {
      await _api.post('/api/v1/agency/pipeline/reorder', {'order': orderedIds}, token: _token);
    } finally {
      await _reload();
    }
  }

  Future<void> deleteStage(String id) async {
    await _api.delete('/api/v1/agency/pipeline/$id', _token);
    await _reload();
  }
}

final pipelineProvider = AsyncNotifierProvider.family<PipelineController, List<LeadStage>, String>(
  PipelineController.new,
);
