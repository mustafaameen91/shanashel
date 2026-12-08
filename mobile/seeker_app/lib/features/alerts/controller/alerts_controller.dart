import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/network/authed_api.dart';
import '../../auth/controller/auth_controller.dart';
import '../domain/saved_alert.dart';

/// Saved alerts. Local while anonymous; merged into the account on sign-in and
/// server-backed thereafter.
class AlertsController extends Notifier<List<SavedAlert>> {
  static const _key = 'saved_alerts';
  SharedPreferences? _prefs;

  @override
  List<SavedAlert> build() {
    ref.listen(authControllerProvider, (_, next) {
      _sync(next.asData?.value != null);
    });
    _sync(ref.read(authControllerProvider).asData?.value != null);
    return const <SavedAlert>[];
  }

  String? get _token => ref.read(authControllerProvider.notifier).currentToken;
  AuthedApi get _api => ref.read(authedApiProvider);

  Future<SharedPreferences> get _p async =>
      _prefs ??= await SharedPreferences.getInstance();

  Future<List<SavedAlert>> _loadLocal() async =>
      ((await _p).getStringList(_key) ?? const <String>[])
          .map(SavedAlert.decode)
          .toList();

  Future<void> _saveLocal(List<SavedAlert> list) async =>
      (await _p).setStringList(_key, list.map((a) => a.encode()).toList());

  Future<List<SavedAlert>> _loadServer(String token) async {
    final data = await _api.get('/alerts', token) as List<dynamic>;
    return data
        .map((e) => SavedAlert.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<void> _sync(bool signedIn) async {
    final token = _token;
    if (signedIn && token != null) {
      final local = await _loadLocal();
      try {
        for (final a in local) {
          await _api.post('/alerts', token, {
            'type': a.type.name,
            'targetId': a.targetId,
            'targetName': a.targetName,
            'targetImage': a.targetImage,
            'frequency': a.frequency.name,
          });
        }
        state = await _loadServer(token);
        await _saveLocal(const []);
      } catch (_) {
        state = local;
      }
    } else {
      state = await _loadLocal();
    }
  }

  Future<void> add({
    required AlertTargetType type,
    required String targetId,
    required String targetName,
    required AlertFrequency frequency,
    String? targetImage,
  }) async {
    final token = _token;
    if (token != null) {
      final data = await _api.post('/alerts', token, {
        'type': type.name,
        'targetId': targetId,
        'targetName': targetName,
        'targetImage': targetImage,
        'frequency': frequency.name,
      });
      state = [SavedAlert.fromJson(data as Map<String, dynamic>), ...state];
    } else {
      final entry = SavedAlert(
        id: DateTime.now().microsecondsSinceEpoch.toString(),
        type: type,
        targetId: targetId,
        targetName: targetName,
        frequency: frequency,
        targetImage: targetImage,
      );
      state = [entry, ...state];
      await _saveLocal(state);
    }
  }

  Future<void> remove(String id) async {
    state = state.where((a) => a.id != id).toList();
    final token = _token;
    if (token != null) {
      try {
        await _api.delete('/alerts/$id', token);
      } catch (_) {
        /* best-effort */
      }
    } else {
      await _saveLocal(state);
    }
  }
}

final alertsProvider = NotifierProvider<AlertsController, List<SavedAlert>>(
  AlertsController.new,
);
