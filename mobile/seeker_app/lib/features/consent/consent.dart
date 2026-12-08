import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/authed_api.dart';
import '../auth/controller/auth_controller.dart';

/// Whether the signed-in user still needs to accept the current terms / privacy
/// versions (Task 13 consent tracking).
class ConsentStatus {
  const ConsentStatus({required this.termsNeeds, required this.privacyNeeds});
  final bool termsNeeds;
  final bool privacyNeeds;

  bool get any => termsNeeds || privacyNeeds;

  /// The legal slugs still pending acceptance.
  List<String> get pending => [
    if (termsNeeds) 'terms',
    if (privacyNeeds) 'privacy',
  ];

  factory ConsentStatus.fromJson(Map<String, dynamic> j) => ConsentStatus(
    termsNeeds: (j['terms']?['needsConsent'] as bool?) ?? false,
    privacyNeeds: (j['privacy']?['needsConsent'] as bool?) ?? false,
  );
}

/// Null when signed out. Re-fetches whenever auth changes.
final consentProvider = FutureProvider<ConsentStatus?>((ref) async {
  final auth = ref.watch(authControllerProvider);
  if (auth.asData?.value == null) return null;
  final token = ref.read(authControllerProvider.notifier).currentToken;
  if (token == null) return null;
  final data = await ref.read(authedApiProvider).get('/consent', token);
  return ConsentStatus.fromJson(data as Map<String, dynamic>);
});

/// Records acceptance of every pending slug, then refreshes the status.
Future<void> acceptConsent(WidgetRef ref, List<String> slugs) async {
  final token = ref.read(authControllerProvider.notifier).currentToken;
  if (token == null) return;
  final api = ref.read(authedApiProvider);
  for (final slug in slugs) {
    await api.post('/consent', token, {'slug': slug});
  }
  ref.invalidate(consentProvider);
}
