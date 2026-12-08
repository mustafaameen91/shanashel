import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api.dart';
import '../../core/auth.dart';
import 'lead_stage.dart';

/// This agency's pipeline stages (ordered). Editable per company.
class PipelineController extends AsyncNotifier<List<LeadStage>> {
  @override
  Future<List<LeadStage>> build() async {
    ref.watch(authProvider); // re-run when auth resolves (token set)
    final token = ref.read(authProvider.notifier).token;
    if (token == null) return const [];
    final data = await ref
        .read(apiProvider)
        .get('/api/v1/agency/pipeline', token: token);
    return (data as List<dynamic>)
        .map((e) => LeadStage.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> refresh() async {
    state = const AsyncValue.loading();
    state = await AsyncValue.guard(build);
  }

  String? get _token => ref.read(authProvider.notifier).token;

  Future<void> addStage(String name, String? colorHex) async {
    final token = _token;
    if (token == null) return;
    await ref.read(apiProvider).post('/api/v1/agency/pipeline', {
      'name': name,
      'color': ?colorHex,
    }, token: token);
    await refresh();
  }

  Future<void> updateStage(
    String id, {
    String? name,
    String? colorHex,
    bool? isDefault,
    bool? isWon,
    bool? isLost,
  }) async {
    final token = _token;
    if (token == null) return;
    await ref.read(apiProvider).patch('/api/v1/agency/pipeline/$id', {
      'name': ?name,
      'color': ?colorHex,
      'isDefault': ?isDefault,
      'isWon': ?isWon,
      'isLost': ?isLost,
    }, token: token);
    await refresh();
  }

  Future<void> reorder(List<String> orderedIds) async {
    final token = _token;
    if (token == null) return;
    await ref.read(apiProvider).post('/api/v1/agency/pipeline/reorder', {
      'order': orderedIds,
    }, token: token);
    await refresh();
  }

  Future<String?> deleteStage(String id) async {
    final token = _token;
    if (token == null) return 'no_token';
    try {
      await ref.read(apiProvider).delete('/api/v1/agency/pipeline/$id', token);
      await refresh();
      return null;
    } on ApiException catch (e) {
      return e.code;
    }
  }
}

final pipelineProvider =
    AsyncNotifierProvider<PipelineController, List<LeadStage>>(
      PipelineController.new,
    );
