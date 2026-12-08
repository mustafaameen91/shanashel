import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'core/auth.dart';
import 'features/auth/login_screen.dart';
import 'features/auth/otp_screen.dart';
import 'features/capture/capture_screen.dart';
import 'features/home/home_screen.dart';
import 'features/jobs/job.dart';
import 'features/leads/lead.dart';
import 'features/leads/lead_detail_screen.dart';
import 'features/leads/pipeline_settings_screen.dart';
import 'features/mylistings/agency_listing.dart';
import 'features/mylistings/listing_form_screen.dart';
import 'features/notifications/notifications_screen.dart';

/// Whether a token was found at boot (set in main via override).
final initialLoggedInProvider = Provider<bool>((_) => false);

final routerProvider = Provider<GoRouter>((ref) {
  final bootLoggedIn = ref.read(initialLoggedInProvider);
  // Re-run the redirect whenever auth changes (sign-in, sign-out, /me resolved),
  // so a successful login moves straight to home without restarting the app.
  final authChanges = ValueNotifier<int>(0);
  ref.listen(authProvider, (_, _) => authChanges.value++);
  ref.onDispose(authChanges.dispose);
  return GoRouter(
    initialLocation: bootLoggedIn ? HomeScreen.path : LoginScreen.path,
    refreshListenable: authChanges,
    redirect: (context, state) {
      final auth = ref.read(authProvider);
      if (auth.isLoading) return null; // wait for /me to resolve
      final loggedIn = auth.asData?.value != null;
      final atAuth =
          state.matchedLocation == LoginScreen.path ||
          state.matchedLocation == OtpScreen.path;
      if (!loggedIn && !atAuth) return LoginScreen.path;
      if (loggedIn && atAuth) return HomeScreen.path;
      return null;
    },
    routes: [
      GoRoute(path: LoginScreen.path, builder: (_, _) => const LoginScreen()),
      GoRoute(
        path: OtpScreen.path,
        builder: (_, state) {
          final args = state.extra as OtpArgs;
          return OtpScreen(phone: args.phone, devCode: args.devCode);
        },
      ),
      GoRoute(path: HomeScreen.path, builder: (_, _) => const HomeScreen()),
      GoRoute(
        path: CaptureScreen.path,
        builder: (_, state) => CaptureScreen(job: state.extra as Job),
      ),
      GoRoute(
        path: ListingFormScreen.path,
        builder: (_, state) =>
            ListingFormScreen(existing: state.extra as AgencyListing?),
      ),
      GoRoute(
        path: NotificationsScreen.path,
        builder: (_, _) => const NotificationsScreen(),
      ),
      GoRoute(
        path: LeadDetailScreen.pathPattern,
        builder: (_, state) => LeadDetailScreen(
          id: state.pathParameters['id']!,
          initial: state.extra as Lead?,
        ),
      ),
      GoRoute(
        path: PipelineSettingsScreen.path,
        builder: (_, _) => const PipelineSettingsScreen(),
      ),
    ],
  );
});
