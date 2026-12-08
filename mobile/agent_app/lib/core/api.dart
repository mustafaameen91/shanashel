import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;

/// API host root. Override with `--dart-define=API_BASE_URL=http://HOST:4100`
const String kApiRoot = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://Tofys-MacBook-Pro.local:4100',
);

class ApiException implements Exception {
  ApiException(this.code, [this.message]);
  final String code;

  /// Server-provided Arabic explanation (e.g. 409 rule violations), when sent.
  final String? message;
  @override
  String toString() => 'ApiException($code)';
}

/// Thin API client. Returns the `data` payload; attaches the Bearer token when
/// given.
class Api {
  final http.Client _c = http.Client();
  static const _timeout = Duration(seconds: 20);

  Map<String, String> _headers(String? token, {bool json = true}) => {
    if (json) 'Content-Type': 'application/json',
    if (token != null) 'Authorization': 'Bearer $token',
  };

  Future<dynamic> get(String path, {String? token}) => _send(
    () => _c
        .get(Uri.parse('$kApiRoot$path'), headers: _headers(token, json: false))
        .timeout(_timeout),
  );

  Future<dynamic> post(
    String path,
    Map<String, dynamic> body, {
    String? token,
  }) => _send(
    () => _c
        .post(
          Uri.parse('$kApiRoot$path'),
          headers: _headers(token),
          body: jsonEncode(body),
        )
        .timeout(_timeout),
  );

  Future<dynamic> patch(
    String path,
    Map<String, dynamic> body, {
    String? token,
  }) => _send(
    () => _c
        .patch(
          Uri.parse('$kApiRoot$path'),
          headers: _headers(token),
          body: jsonEncode(body),
        )
        .timeout(_timeout),
  );

  Future<dynamic> delete(String path, String token) => _send(
    () => _c
        .delete(
          Uri.parse('$kApiRoot$path'),
          headers: _headers(token, json: false),
        )
        .timeout(_timeout),
  );

  /// Uploads a photo (multipart) and returns its stored URL.
  Future<String> uploadPhoto(String path, String token, File file) async {
    final req = http.MultipartRequest('POST', Uri.parse('$kApiRoot$path'))
      ..headers['Authorization'] = 'Bearer $token'
      ..files.add(await http.MultipartFile.fromPath('file', file.path));
    try {
      final streamed = await req.send().timeout(_timeout);
      final res = await http.Response.fromStream(streamed);
      final data = _unwrap(res);
      return (data as Map<String, dynamic>)['url'] as String;
    } catch (e) {
      debugPrint('[Api] upload failed: $e');
      throw ApiException('network_error');
    }
  }

  Future<dynamic> _send(Future<http.Response> Function() run) async {
    final http.Response res;
    try {
      res = await run();
    } catch (e) {
      debugPrint('[Api] request failed: $e');
      throw ApiException('network_error');
    }
    return _unwrap(res);
  }

  dynamic _unwrap(http.Response res) {
    final body = res.body.isEmpty
        ? <String, dynamic>{}
        : jsonDecode(utf8.decode(res.bodyBytes));
    if (res.statusCode >= 200 && res.statusCode < 300) {
      if (body is Map<String, dynamic> && body.containsKey('data')) {
        return body['data'];
      }
      return body;
    }
    final code = body is Map<String, dynamic> ? body['error'] : null;
    final msg = body is Map<String, dynamic> ? body['message'] : null;
    throw ApiException(
      (code as String?) ?? 'http_${res.statusCode}',
      msg as String?,
    );
  }
}

final apiProvider = Provider<Api>((ref) => Api());
