import 'dart:async';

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

  /// Records the contact and routes it to the listing's agency as a lead
  /// (POST /listings/:id/contact). Returns the agency's call / WhatsApp
  /// numbers from that response, or null when the contact could not be
  /// recorded (offline, listing gone). The app never dials a number the API
  /// did not hand out for this listing (hard rule #6: tracked contact only).
  Future<ContactNumbers?> add({
    required String listingId,
    required EnquiryChannel channel,
  }) async {
    // Include the buyer's phone as a callback number when signed in.
    final phone = ref.read(authControllerProvider).asData?.value?.phone;
    ContactNumbers? numbers;
    try {
      final data = await ref.read(apiClientProvider).postData(
        '/listings/$listingId/contact',
        {'channel': channel.name, 'seekerPhone': phone},
      );
      if (data is Map<String, dynamic>) {
        numbers = ContactNumbers(
          phone: data['phone'] as String?,
          whatsapp: data['whatsapp'] as String?,
        );
      }
    } catch (_) {
      numbers = null;
    }
    unawaited(
      _record(listingId, channel),
    ); // history write must not delay the dial
    return numbers;
  }

  Future<void> _record(String listingId, EnquiryChannel channel) async {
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

/// The agency line the API returned for one contact tap.
class ContactNumbers {
  const ContactNumbers({this.phone, this.whatsapp});
  final String? phone; // E.164, for tel:
  final String? whatsapp; // digits only, for wa.me
}

final enquiriesProvider = NotifierProvider<EnquiriesController, List<Enquiry>>(
  EnquiriesController.new,
);
