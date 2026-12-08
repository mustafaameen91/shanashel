import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'api.dart';

class AgentUser {
  const AgentUser({
    required this.id,
    required this.phone,
    required this.role,
    this.name,
    this.agencyId,
  });

  final String id;
  final String phone;
  final String role;
  final String? name;
  final String? agencyId;

  /// Field/CRM staff who use this app (new web roles + legacy names from the old API).
  static const staffRoles = {'AGENCY_OWNER', 'MANAGER', 'AGENT', 'RENTAL_AGENT', 'AGENCY_AGENT'};
  bool get isStaff => staffRoles.contains(role);

  /// Owners and managers see team-wide data, approve transfers and edit the pipeline.
  bool get isManager => role == 'AGENCY_OWNER' || role == 'MANAGER';

  /// Tracks this role works (web allowedTracks): AGENT = SALE, RENTAL_AGENT = RENT, managers both.
  List<String> get tracks => switch (role) {
    'AGENT' || 'AGENCY_AGENT' => const ['SALE'],
    'RENTAL_AGENT' => const ['RENT'],
    _ => const ['SALE', 'RENT'],
  };

  factory AgentUser.fromJson(Map<String, dynamic> j) => AgentUser(
    id: j['id'] as String,
    phone: j['phone'] as String,
    role: j['role'] as String,
    name: j['name'] as String?,
    agencyId: j['agencyId'] as String?,
  );
}

class AuthController extends AsyncNotifier<AgentUser?> {
  static const _key = 'agent_token';
  // Dev-only auto-login. Empty in production (no --dart-define), so inert.
  // Build with: --dart-define=DEV_PHONE=+9647700000002
  static const _devPhone = String.fromEnvironment('DEV_PHONE');
  String? _token;

  @override
  Future<AgentUser?> build() async {
    final prefs = await SharedPreferences.getInstance();
    _token = prefs.getString(_key);
    if (_token == null && _devPhone.isNotEmpty) {
      try {
        final code = await requestOtp(_devPhone);
        if (code != null) {
          final data = await ref.read(apiProvider).post(
            '/api/v1/auth/otp/verify',
            {'phone': _devPhone, 'code': code},
          );
          _token = (data as Map<String, dynamic>)['token'] as String;
          await prefs.setString(_key, _token!);
        }
      } catch (_) {
        /* ignore — fall through to the normal null-token path */
      }
    }
    if (_token == null) return null;
    try {
      final data = await ref
          .read(apiProvider)
          .get('/api/v1/auth/me', token: _token);
      final user = AgentUser.fromJson(data as Map<String, dynamic>);
      if (!user.isStaff) {
        await _clear();
        return null;
      }
      return user;
    } catch (_) {
      await _clear();
      return null;
    }
  }

  String? get token => _token;

  Future<String?> requestOtp(String phone) async {
    final data = await ref.read(apiProvider).post('/api/v1/auth/otp/request', {
      'phone': phone,
    });
    return (data as Map<String, dynamic>)['devCode'] as String?;
  }

  /// Verifies the OTP; throws 'not_agency_staff' if the account isn't staff.
  Future<void> verifyOtp(String phone, String code) async {
    final data = await ref.read(apiProvider).post('/api/v1/auth/otp/verify', {
      'phone': phone,
      'code': code,
    });
    final map = data as Map<String, dynamic>;
    final user = AgentUser.fromJson(map['user'] as Map<String, dynamic>);
    if (!user.isStaff) {
      throw ApiException('not_agency_staff');
    }
    _token = map['token'] as String;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_key, _token!);
    state = AsyncData(user);
  }

  Future<void> signOut() async {
    await _clear();
    state = const AsyncData(null);
  }

  Future<void> _clear() async {
    _token = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_key);
  }
}

final authProvider = AsyncNotifierProvider<AuthController, AgentUser?>(
  AuthController.new,
);
