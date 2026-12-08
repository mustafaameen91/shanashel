import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';

import '../../features/about/presentation/about_screen.dart';
import '../../features/agency/presentation/agency_screen.dart';
import '../../features/account/presentation/account_screen.dart';
import '../../features/account/presentation/change_number_screen.dart';
import '../../features/alerts/presentation/alerts_screen.dart';
import '../../features/alerts/presentation/new_alert_screen.dart';
import '../../features/auth/presentation/auth_screen.dart';
import '../../features/auth/presentation/otp_screen.dart';
import '../../features/brokers/domain/broker.dart';
import '../../features/compare/compare_screen.dart';
import '../../features/brokers/presentation/broker_detail_screen.dart';
import '../../features/brokers/presentation/brokers_screen.dart';
import '../../features/developers/domain/developer.dart';
import '../../features/developers/presentation/developer_detail_screen.dart';
import '../../features/developers/presentation/developers_screen.dart';
import '../../features/developers/presentation/project_detail_screen.dart';
import '../../features/enquiries/presentation/enquiries_screen.dart';
import '../../features/legal/legal_screen.dart';
import '../../features/listing_detail/presentation/listing_detail_screen.dart';
import '../../features/notifications/presentation/notifications_screen.dart';
import '../../features/saved/presentation/saved_screen.dart';
import '../../features/search/presentation/filters_screen.dart';
import '../../features/support/presentation/support_screen.dart';
import '../../features/viewings/presentation/my_viewings_screen.dart';
import '../../features/search/presentation/search_screen.dart';
import '../../features/shell/presentation/app_shell.dart';
import '../../shared/models/listing.dart';
import '../../shared/widgets/app_background.dart';

/// App routing. A [StatefulShellRoute] gives each bottom-nav tab its own
/// navigation stack and preserved state (BUILD-DOC section 6: 4 tabs).
///
/// Adding a screen = add a route. Deleting a feature folder = remove its route.
/// Nothing else needs to change.
final GoRouter appRouter = GoRouter(
  initialLocation: SearchScreen.path,
  routes: [
    StatefulShellRoute.indexedStack(
      builder: (context, state, navigationShell) =>
          AppShell(navigationShell: navigationShell),
      branches: [
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: SearchScreen.path,
              builder: (_, _) => const SearchScreen(),
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: SavedScreen.path,
              builder: (_, _) => const SavedScreen(),
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: EnquiriesScreen.path,
              builder: (_, _) => const EnquiriesScreen(),
            ),
          ],
        ),
        StatefulShellBranch(
          routes: [
            GoRoute(
              path: AccountScreen.path,
              builder: (_, _) => const AccountScreen(),
            ),
          ],
        ),
      ],
    ),
    // Full-screen routes pushed on top of the shell (they cover the nav).
    // A native-style side slide moves only the content; the blurred background
    // is painted fixed behind it (see [_slidePage]), so it never seams or
    // reveals the page underneath.
    GoRoute(
      path: '${ListingDetailScreen.path}/:id',
      pageBuilder: (context, state) => _slidePage(
        state,
        ListingDetailScreen(
          listingId: state.pathParameters['id']!,
          listing: state.extra as Listing?,
        ),
      ),
    ),
    GoRoute(
      path: '${AgencyScreen.path}/:id',
      pageBuilder: (context, state) => _slidePage(
        state,
        AgencyScreen(
          agencyId: state.pathParameters['id']!,
          name: state.extra as String?,
        ),
      ),
    ),
    GoRoute(
      path: BrokersScreen.path,
      pageBuilder: (context, state) => _slidePage(state, const BrokersScreen()),
    ),
    GoRoute(
      path: '${BrokerDetailScreen.path}/:id',
      pageBuilder: (context, state) => _slidePage(
        state,
        BrokerDetailScreen(
          brokerId: state.pathParameters['id']!,
          broker: state.extra as Broker?,
        ),
      ),
    ),
    GoRoute(
      path: DevelopersScreen.path,
      pageBuilder: (context, state) =>
          _slidePage(state, const DevelopersScreen()),
    ),
    GoRoute(
      path: '${DeveloperDetailScreen.path}/:id',
      pageBuilder: (context, state) => _slidePage(
        state,
        DeveloperDetailScreen(
          developerId: state.pathParameters['id']!,
          developer: state.extra as Developer?,
        ),
      ),
    ),
    GoRoute(
      path: '${ProjectDetailScreen.path}/:id',
      pageBuilder: (context, state) => _slidePage(
        state,
        ProjectDetailScreen(projectId: state.pathParameters['id']!),
      ),
    ),
    GoRoute(
      path: AboutScreen.path,
      pageBuilder: (context, state) => _slidePage(state, const AboutScreen()),
    ),
    GoRoute(
      path: AlertsScreen.path,
      pageBuilder: (context, state) => _slidePage(state, const AlertsScreen()),
    ),
    GoRoute(
      path: NewAlertScreen.path,
      pageBuilder: (context, state) =>
          _slidePage(state, const NewAlertScreen()),
    ),
    GoRoute(
      path: NotificationsScreen.path,
      pageBuilder: (context, state) =>
          _slidePage(state, const NotificationsScreen()),
    ),
    GoRoute(
      path: FiltersScreen.path,
      pageBuilder: (context, state) => _slidePage(state, const FiltersScreen()),
    ),
    GoRoute(
      path: MyViewingsScreen.path,
      pageBuilder: (context, state) =>
          _slidePage(state, const MyViewingsScreen()),
    ),
    GoRoute(
      path: SupportScreen.path,
      pageBuilder: (context, state) => _slidePage(state, const SupportScreen()),
    ),
    GoRoute(
      path: CompareScreen.path,
      pageBuilder: (context, state) => _slidePage(state, const CompareScreen()),
    ),
    GoRoute(
      path: ChangeNumberScreen.path,
      pageBuilder: (context, state) =>
          _slidePage(state, const ChangeNumberScreen()),
    ),
    GoRoute(
      path: '${LegalScreen.path}/:slug',
      pageBuilder: (context, state) => _slidePage(
        state,
        LegalScreen(
          slug: state.pathParameters['slug']!,
          title: (state.extra as String?) ?? '',
        ),
      ),
    ),
    GoRoute(
      path: AuthScreen.path,
      pageBuilder: (context, state) => _slidePage(state, const AuthScreen()),
    ),
    GoRoute(
      path: OtpScreen.path,
      pageBuilder: (context, state) {
        final args = state.extra as OtpArgs;
        return _slidePage(
          state,
          OtpScreen(phone: args.phone, devCode: args.devCode),
        );
      },
    ),
  ],
);

/// Native-style side slide for pushed full-screen routes. The content slides in
/// from the trailing edge (right in LTR, left in RTL) while the blurred
/// background stays fixed behind it — so there is no background seam and the
/// route underneath is never revealed. The pushed screens are therefore
/// transparent; this supplies their background.
CustomTransitionPage<void> _slidePage(GoRouterState state, Widget child) {
  return CustomTransitionPage<void>(
    key: state.pageKey,
    transitionDuration: const Duration(milliseconds: 280),
    reverseTransitionDuration: const Duration(milliseconds: 240),
    child: child,
    transitionsBuilder: (context, animation, secondaryAnimation, child) {
      final isRtl = Directionality.of(context) == TextDirection.rtl;
      final position =
          Tween<Offset>(
            begin: Offset(isRtl ? -1 : 1, 0),
            end: Offset.zero,
          ).animate(
            CurvedAnimation(
              parent: animation,
              curve: Curves.easeOutCubic,
              reverseCurve: Curves.easeInCubic,
            ),
          );
      return Stack(
        children: [
          // Fixed, opaque background — does not slide, so no seam.
          const Positioned.fill(child: AppBackground()),
          SlideTransition(position: position, child: child),
        ],
      );
    },
  );
}
