import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/network/api_client.dart';
import '../../../core/network/authed_api.dart';
import '../../auth/controller/auth_controller.dart';
import '../domain/enquiry.dart';

/// The seeker's enquiries (contact history), newest first. Local while
/// anonymous; merged into the account on sign-in and server-backed thereafter.
class EnquiriesController extends Notifier<List<Enquiry>> {
  static const _key = 'enquiries';
  SharedPreferences? _prefs;

  @override
  List<Enquiry> build() {
    ref.listen(authControllerProvider, (_, next) {
      _sync(next.asData?.value != null);
    });
    _sync(ref.read(authControllerProvider).asData?.value != null);
    return const <Enquiry>[];
  }

  String? get _token => ref.read(authControllerProvider.notifier).currentToken;
  AuthedApi get _api => ref.read(authedApiProvider);

  Future<SharedPreferences> get _p async =>
      _prefs ??= await SharedPreferences.getInstance();

  Future<List<Enquiry>> _loadLocal() async =>
      ((await _p).getStringList(_key) ?? const <String>[])
          .map(Enquiry.decode)
          .toList();

  Future<void> _saveLocal(List<Enquiry> list) async =>
      (await _p).setStringList(_key, list.map((e) => e.encode()).toList());

  Enquiry _fromServer(Map<String, dynamic> j) => Enquiry(
    id: j['id'] as String,
    listingId: j['listingId'] as String,
    channel: EnquiryChannel.fromName(j['channel'] as String),
    createdAtMillis: j['createdAtMillis'] as int,
  );

  Future<List<Enquiry>> _loadServer(String token) async {
    final data = await _api.get('/enquiries', token) as List<dynamic>;
    return data.map((e) => _fromServer(e as Map<String, dynamic>)).toList();
  }

  Future<void> _sync(bool signedIn) async {
    final token = _token;
    if (signedIn && token != null) {
      final local = await _loadLocal();
      try {
        for (final e in local.reversed) {
          await _api.post('/enquiries', token, {
            'listingId': e.listingId,
            'channel': e.channel.name,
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
    required String listingId,
    required EnquiryChannel channel,
  }) async {
    // Route the contact to the listing's agency as a lead (fire-and-forget).
    // Include the buyer's phone as a callback number when signed in.
    final phone = ref.read(authControllerProvider).asData?.value?.phone;
    ref
        .read(apiClientProvider)
        .postData('/listings/$listingId/contact', {
          'channel': channel.name,
          'seekerPhone': phone,
        })
        .catchError((_) {});

    final token = _token;
    if (token != null) {
      try {
        final data = await _api.post('/enquiries', token, {
          'listingId': listingId,
          'channel': channel.name,
        });
        state = [_fromServer(data as Map<String, dynamic>), ...state];
        return;
      } catch (_) {
        /* fall through to local so the record isn't lost */
      }
    }
    final entry = Enquiry(
      id: DateTime.now().microsecondsSinceEpoch.toString(),
      listingId: listingId,
      channel: channel,
      createdAtMillis: DateTime.now().millisecondsSinceEpoch,
    );
    state = [entry, ...state];
    if (token == null) await _saveLocal(state);
  }
}

final enquiriesProvider = NotifierProvider<EnquiriesController, List<Enquiry>>(
  EnquiriesController.new,
);
