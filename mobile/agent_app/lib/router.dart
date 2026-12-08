import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'core/auth.dart';
import 'features/auth/login_screen.dart';
import 'features/auth/otp_screen.dart';
import 'features/capture/capture_screen.dart';
import 'features/clients/client_screen.dart';
import 'features/clients/clients_screen.dart';
import 'features/home/home_screen.dart';
import 'features/jobs/job.dart';
import 'features/jobs/jobs_screen.dart';
import 'features/leads/lead_detail_screen.dart';
import 'features/leads/pipeline_settings_screen.dart';
import 'features/mylistings/agency_listing.dart';
import 'features/mylistings/listing_form_screen.dart';
import 'features/mylistings/my_listings_screen.dart';
import 'features/notifications/notifications_screen.dart';
import 'features/transfers/transfers_screen.dart';
import 'shared/app_page.dart';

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
      final atAuth = state.matchedLocation == LoginScreen.path || state.matchedLocation == OtpScreen.path;
      if (!loggedIn && !atAuth) return LoginScreen.path;
      if (loggedIn && atAuth) return HomeScreen.path;
      return null;
    },
    routes: [
      GoRoute(path: LoginScreen.path, pageBuilder: (_, s) => AppPage(key: s.pageKey, child: const LoginScreen())),
      GoRoute(
        path: OtpScreen.path,
        pageBuilder: (_, state) {
          final args = state.extra as OtpArgs;
          return AppPage(key: state.pageKey, child: OtpScreen(phone: args.phone, devCode: args.devCode));
        },
      ),
      GoRoute(path: HomeScreen.path, pageBuilder: (_, s) => AppPage(key: s.pageKey, child: const HomeScreen())),
      GoRoute(path: CaptureScreen.path, pageBuilder: (_, state) => AppPage(key: state.pageKey, child: CaptureScreen(job: state.extra as Job))),
      GoRoute(path: ListingFormScreen.path, pageBuilder: (_, state) => AppPage(key: state.pageKey, child: ListingFormScreen(existing: state.extra as AgencyListing?))),
      GoRoute(path: MyListingsScreen.path, pageBuilder: (_, s) => AppPage(key: s.pageKey, child: const MyListingsScreen())),
      GoRoute(path: JobsScreen.path, pageBuilder: (_, s) => AppPage(key: s.pageKey, child: const JobsScreen())),
      GoRoute(path: NotificationsScreen.path, pageBuilder: (_, s) => AppPage(key: s.pageKey, child: const NotificationsScreen())),
      GoRoute(path: LeadDetailScreen.pathPattern, pageBuilder: (_, state) => AppPage(key: state.pageKey, child: LeadDetailScreen(id: state.pathParameters['id']!))),
      GoRoute(path: ClientsScreen.path, pageBuilder: (_, s) => AppPage(key: s.pageKey, child: const ClientsScreen())),
      GoRoute(path: ClientScreen.pathPattern, pageBuilder: (_, state) => AppPage(key: state.pageKey, child: ClientScreen(id: state.pathParameters['id']!))),
      GoRoute(path: TransfersScreen.path, pageBuilder: (_, s) => AppPage(key: s.pageKey, child: const TransfersScreen())),
      GoRoute(
        path: PipelineSettingsScreen.path,
        pageBuilder: (_, state) => AppPage(key: state.pageKey, child: PipelineSettingsScreen(initialTrack: state.extra as String?)),
      ),
    ],
  );
});
