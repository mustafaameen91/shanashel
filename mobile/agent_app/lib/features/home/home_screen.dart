import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../theme/app_icons.dart';
import '../board/board_screen.dart';
import '../followups/followups_screen.dart';
import '../leads/leads_screen.dart';
import '../notifications/badges.dart';
import '../viewings/viewings_screen.dart';
import 'dashboard_screen.dart';

/// Bottom-nav tabs (field staff's daily loop). Listings, verification, clients and
/// transfers open from the home dashboard.
abstract final class HomeTab {
  static const home = 0, leads = 1, board = 2, followups = 3, viewings = 4;
}

/// Selected tab, so deep links (notifications) can switch it.
final homeTabProvider = StateProvider<int>((_) => HomeTab.home);

class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});
  static const String path = '/home';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final index = ref.watch(homeTabProvider);
    final b = ref.watch(badgesProvider);
    Widget badged(IconData icon, int n) => Badge(
      isLabelVisible: n > 0,
      label: Text(n > 99 ? '99+' : '$n'),
      child: Icon(icon),
    );
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: IndexedStack(
        index: index,
        children: const [DashboardScreen(), LeadsScreen(), BoardScreen(), FollowUpsScreen(), ViewingsScreen()],
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: index,
        onDestinationSelected: (i) {
          ref.read(homeTabProvider.notifier).state = i;
          ref.read(badgesProvider.notifier).refresh();
        },
        destinations: [
          const NavigationDestination(icon: Icon(AppIcons.home), label: 'الرئيسية'),
          NavigationDestination(icon: badged(AppIcons.leads, b.newLeads), label: 'الطلبات'),
          const NavigationDestination(icon: Icon(AppIcons.board), label: 'الصفقات'),
          NavigationDestination(icon: badged(AppIcons.followup, b.overdueFollowups), label: 'المتابعات'),
          NavigationDestination(icon: badged(AppIcons.calendar, b.pendingViewings), label: 'المعاينات'),
        ],
      ),
    );
  }
}
