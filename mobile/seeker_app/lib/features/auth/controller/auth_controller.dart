import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/network/authed_api.dart';
import '../data/auth_repository.dart';
import '../domain/app_user.dart';

/// App-wide auth state: the current [AppUser] (null = signed out). The JWT is
/// persisted; on startup we restore it and fetch `/me`.
class AuthController extends AsyncNotifier<AppUser?> {
  static const _tokenKey = 'auth_token';
  String? _token;

  @override
  Future<AppUser?> build() async {
    final prefs = await SharedPreferences.getInstance();
    _token = prefs.getString(_tokenKey);
    if (_token == null) return null;
    try {
      return await ref.read(authRepositoryProvider).me(_token!);
    } catch (_) {
      await _clearToken();
      return null;
    }
  }

  bool get isSignedIn => state.asData?.value != null;

  /// Current JWT, or null when signed out. Used by per-user repositories.
  String? get currentToken => _token;

  /// Sends an OTP; returns the dev code (until an SMS gateway exists).
  Future<String?> requestOtp(String phone) =>
      ref.read(authRepositoryProvider).requestOtp(phone);

  /// Verifies the OTP and signs in (persists token, sets user).
  Future<void> verifyOtp(String phone, String code) async {
    final session = await ref
        .read(authRepositoryProvider)
        .verifyOtp(phone, code);
    _token = session.token;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_tokenKey, session.token);
    state = AsyncData(session.user);
  }

  /// Update the display name (Task 16). Refreshes local user on success.
  Future<void> updateName(String name) async {
    final token = _token;
    if (token == null) return;
    final data = await ref.read(authedApiProvider).patch('/profile', token, {
      'name': name,
    });
    state = AsyncData(AppUser.fromJson(data as Map<String, dynamic>));
  }

  /// Start a change-number: OTP goes to the NEW number. Returns the dev code.
  Future<String?> requestPhoneChange(String phone) async {
    final token = _token;
    if (token == null) return null;
    final data = await ref.read(authedApiProvider).post(
      '/phone/request',
      token,
      {'phone': phone},
    );
    return (data as Map<String, dynamic>)['devCode'] as String?;
  }

  /// Confirm the OTP and switch to the new number. Refreshes local user.
  Future<void> verifyPhoneChange(String phone, String code) async {
    final token = _token;
    if (token == null) return;
    final data = await ref.read(authedApiProvider).post(
      '/phone/verify',
      token,
      {'phone': phone, 'code': code},
    );
    state = AsyncData(AppUser.fromJson(data as Map<String, dynamic>));
  }

  /// Permanently delete the account, then sign out locally.
  Future<void> deleteAccount() async {
    final token = _token;
    if (token != null) {
      await ref.read(authedApiProvider).delete('/', token);
    }
    await _clearToken();
    state = const AsyncData(null);
  }

  Future<void> signOut() async {
    await _clearToken();
    state = const AsyncData(null);
  }

  Future<void> _clearToken() async {
    _token = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_tokenKey);
  }
}

final authControllerProvider = AsyncNotifierProvider<AuthController, AppUser?>(
  AuthController.new,
);
