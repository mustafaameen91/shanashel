import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;

/// Base URL of the Shnasheel public API.
///
/// Default is the dev machine's LAN IP so it works on a **real device** (where
/// `localhost` would mean the phone itself) as well as the iOS simulator. The
/// phone and the Mac must be on the same Wi‑Fi.
///
/// Override per environment/machine with:
///   `flutter run --dart-define=API_BASE_URL=http://HOST:4100/api/public/v1`
/// (iOS simulator: `http://localhost:4100/...`; Android emulator:
/// `http://10.0.2.2:4100/...`).
const String kApiBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://Tofys-MacBook-Pro.local:4100/api/public/v1',
);

/// Authenticated API base, derived from the same host as [kApiBaseUrl].
final String kAuthBaseUrl = kApiBaseUrl.replaceFirst(
  '/api/public/v1',
  '/api/v1/auth',
);

/// Per-user API base (favourites, enquiries, alerts), same host.
final String kMeBaseUrl = kApiBaseUrl.replaceFirst(
  '/api/public/v1',
  '/api/v1/me',
);

class ApiException implements Exception {
  ApiException(this.message);
  final String message;
  @override
  String toString() => 'ApiException: $message';
}

/// Thin HTTP client over the public API. Returns the decoded `data` payload.
class ApiClient {
  ApiClient({http.Client? client, this.baseUrl = kApiBaseUrl})
    : _client = client ?? http.Client();

  final http.Client _client;
  final String baseUrl;

  /// GET [path] (e.g. `/listings`) with optional query params; returns the
  /// value under the `data` key of the JSON envelope.
  Future<dynamic> getData(String path, {Map<String, String>? query}) async {
    final uri = Uri.parse(
      '$baseUrl$path',
    ).replace(queryParameters: (query == null || query.isEmpty) ? null : query);
    final http.Response res;
    try {
      res = await _client.get(uri).timeout(const Duration(seconds: 15));
    } catch (e) {
      debugPrint('[ApiClient] GET $uri failed: $e');
      throw ApiException('Network error: $e');
    }
    if (res.statusCode != 200) {
      debugPrint('[ApiClient] GET $uri -> HTTP ${res.statusCode}');
      throw ApiException('HTTP ${res.statusCode} for $uri');
    }
    final body = jsonDecode(utf8.decode(res.bodyBytes));
    if (body is Map<String, dynamic> && body.containsKey('data')) {
      return body['data'];
    }
    throw ApiException('Unexpected response shape for $uri');
  }

  /// POST [path] with a JSON [body]. Used for lightweight writes like recording
  /// a contact/lead. Returns the `data` payload (null when absent). Throws on
  /// network/HTTP error.
  Future<dynamic> postData(String path, Map<String, dynamic> body) async {
    final uri = Uri.parse('$baseUrl$path');
    final http.Response res;
    try {
      res = await _client
          .post(
            uri,
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode(body),
          )
          .timeout(const Duration(seconds: 15));
    } catch (e) {
      debugPrint('[ApiClient] POST $uri failed: $e');
      throw ApiException('Network error: $e');
    }
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw ApiException('HTTP ${res.statusCode} for $uri');
    }
    if (res.bodyBytes.isEmpty) return null;
    final decoded = jsonDecode(utf8.decode(res.bodyBytes));
    return decoded is Map<String, dynamic> ? decoded['data'] : null;
  }
}

final apiClientProvider = Provider<ApiClient>((ref) => ApiClient());
