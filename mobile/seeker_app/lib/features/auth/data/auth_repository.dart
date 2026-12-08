import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:http/http.dart' as http;

import '../../../core/network/api_client.dart';
import '../domain/app_user.dart';

/// Error carrying the API's machine code (e.g. `otp_invalid`, `otp_expired`).
class AuthException implements Exception {
  AuthException(this.code);
  final String code;
  @override
  String toString() => 'AuthException($code)';
}

class AuthSession {
  const AuthSession({required this.token, required this.user});
  final String token;
  final AppUser user;
}

class AuthRepository {
  AuthRepository({http.Client? client}) : _client = client ?? http.Client();
  final http.Client _client;

  static const _timeout = Duration(seconds: 15);

  /// Requests an OTP for [phone]. Returns the dev code (backend returns it while
  /// there is no SMS gateway; null in production).
  Future<String?> requestOtp(String phone) async {
    final res = await _post('/otp/request', {'phone': phone});
    final data = _data(res);
    return data['devCode'] as String?;
  }

  Future<AuthSession> verifyOtp(String phone, String code) async {
    final res = await _post('/otp/verify', {'phone': phone, 'code': code});
    final data = _data(res);
    return AuthSession(
      token: data['token'] as String,
      user: AppUser.fromJson(data['user'] as Map<String, dynamic>),
    );
  }

  Future<AppUser> me(String token) async {
    final http.Response res;
    try {
      res = await _client
          .get(
            Uri.parse('$kAuthBaseUrl/me'),
            headers: {'Authorization': 'Bearer $token'},
          )
          .timeout(_timeout);
    } catch (e) {
      debugPrint('[AuthRepository] GET /me failed: $e');
      throw AuthException('network_error');
    }
    if (res.statusCode != 200) throw AuthException('unauthorized');
    final body = jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
    return AppUser.fromJson(body['data'] as Map<String, dynamic>);
  }

  Future<http.Response> _post(String path, Map<String, dynamic> body) async {
    try {
      return await _client
          .post(
            Uri.parse('$kAuthBaseUrl$path'),
            headers: {'Content-Type': 'application/json'},
            body: jsonEncode(body),
          )
          .timeout(_timeout);
    } catch (e) {
      debugPrint('[AuthRepository] POST $path failed: $e');
      throw AuthException('network_error');
    }
  }

  /// Unwraps `{data}` on 200, or throws [AuthException] with the API error code.
  Map<String, dynamic> _data(http.Response res) {
    final body = jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
    if (res.statusCode == 200 && body['data'] != null) {
      return body['data'] as Map<String, dynamic>;
    }
    throw AuthException((body['error'] as String?) ?? 'error');
  }
}

final authRepositoryProvider = Provider<AuthRepository>(
  (ref) => AuthRepository(),
);
