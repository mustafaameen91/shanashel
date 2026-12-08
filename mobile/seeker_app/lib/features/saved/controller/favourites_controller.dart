import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/network/authed_api.dart';
import '../../auth/controller/auth_controller.dart';

/// Global favourites (wishlist): the set of favourited listing ids.
///
/// Anonymous seekers favourite locally (BUILD-DOC 9: offline-tolerant). On
/// sign-in the local set is merged into the account and thereafter lives on the
/// server; writes go to the server while signed in, local while anonymous.
class FavouritesController extends Notifier<Set<String>> {
  static const _key = 'favourite_listing_ids';
  SharedPreferences? _prefs;

  @override
  Set<String> build() {
    ref.listen(authControllerProvider, (_, next) {
      _sync(next.asData?.value != null);
    });
    _sync(ref.read(authControllerProvider).asData?.value != null);
    return <String>{};
  }

  String? get _token => ref.read(authControllerProvider.notifier).currentToken;

  Future<SharedPreferences> get _p async =>
      _prefs ??= await SharedPreferences.getInstance();

  Future<Set<String>> _loadLocal() async =>
      (await _p).getStringList(_key)?.toSet() ?? <String>{};

  Future<void> _saveLocal(Set<String> ids) async =>
      (await _p).setStringList(_key, ids.toList());

  /// Reconcile state with the current auth status.
  Future<void> _sync(bool signedIn) async {
    final token = _token;
    if (signedIn && token != null) {
      final local = await _loadLocal();
      try {
        final data = await ref.read(authedApiProvider).post(
          '/favourites/merge',
          token,
          {'listingIds': local.toList()},
        );
        state = (data as List<dynamic>).cast<String>().toSet();
        await _saveLocal(<String>{}); // merged into the account
      } catch (_) {
        state = local; // offline: keep showing local
      }
    } else {
      state = await _loadLocal();
    }
  }

  bool isFavourite(String id) => state.contains(id);

  Future<void> toggle(String id) async {
    final next = Set<String>.from(state);
    final adding = !next.contains(id);
    if (adding) {
      next.add(id);
    } else {
      next.remove(id);
    }
    state = next; // optimistic

    final token = _token;
    if (token != null) {
      final api = ref.read(authedApiProvider);
      try {
        if (adding) {
          await api.put('/favourites/$id', token);
        } else {
          await api.delete('/favourites/$id', token);
        }
      } catch (_) {
        /* best-effort; UI already reflects the change */
      }
    } else {
      await _saveLocal(next);
    }
  }
}

final favouritesProvider = NotifierProvider<FavouritesController, Set<String>>(
  FavouritesController.new,
);
