import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;

import 'api_client.dart';

/// HTTP helper for the per-user API (`/api/v1/me/*`). Every call carries the
/// Bearer token and returns the `data` payload.
class AuthedApi {
  AuthedApi({http.Client? client}) : _client = client ?? http.Client();
  final http.Client _client;

  static const _timeout = Duration(seconds: 15);

  Map<String, String> _headers(String token, {bool json = false}) => {
    'Authorization': 'Bearer $token',
    if (json) 'Content-Type': 'application/json',
  };

  Future<dynamic> get(String path, String token) => _send(
    () => _client
        .get(Uri.parse('$kMeBaseUrl$path'), headers: _headers(token))
        .timeout(_timeout),
  );

  Future<dynamic> post(String path, String token, Map<String, dynamic> body) =>
      _send(
        () => _client
            .post(
              Uri.parse('$kMeBaseUrl$path'),
              headers: _headers(token, json: true),
              body: jsonEncode(body),
            )
            .timeout(_timeout),
      );

  Future<dynamic> put(String path, String token) => _send(
    () => _client
        .put(Uri.parse('$kMeBaseUrl$path'), headers: _headers(token))
        .timeout(_timeout),
  );

  Future<dynamic> patch(String path, String token, Map<String, dynamic> body) =>
      _send(
        () => _client
            .patch(
              Uri.parse('$kMeBaseUrl$path'),
              headers: _headers(token, json: true),
              body: jsonEncode(body),
            )
            .timeout(_timeout),
      );

  Future<dynamic> delete(String path, String token) => _send(
    () => _client
        .delete(Uri.parse('$kMeBaseUrl$path'), headers: _headers(token))
        .timeout(_timeout),
  );

  Future<dynamic> _send(Future<http.Response> Function() run) async {
    final http.Response res;
    try {
      res = await run();
    } catch (e) {
      debugPrint('[AuthedApi] request failed: $e');
      throw ApiException('network_error');
    }
    if (res.statusCode != 200) {
      throw ApiException('HTTP ${res.statusCode}');
    }
    final body = jsonDecode(utf8.decode(res.bodyBytes));
    if (body is Map<String, dynamic> && body.containsKey('data')) {
      return body['data'];
    }
    throw ApiException('unexpected response');
  }
}

final authedApiProvider = Provider<AuthedApi>((ref) => AuthedApi());
