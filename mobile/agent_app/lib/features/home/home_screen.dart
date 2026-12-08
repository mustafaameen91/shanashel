import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../theme/app_icons.dart';
import '../jobs/jobs_screen.dart';
import '../leads/leads_controller.dart';
import '../leads/leads_screen.dart';
import '../mylistings/my_listings_screen.dart';
import '../performance/performance_screen.dart';
import '../viewings/viewings_controller.dart';
import '../viewings/viewings_screen.dart';

/// Agent home: bottom-nav shell over Leads (the daily hub) and Verify.
class HomeScreen extends ConsumerStatefulWidget {
  const HomeScreen({super.key});
  static const String path = '/home';

  @override
  ConsumerState<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends ConsumerState<HomeScreen> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final newLeads = ref.watch(newLeadsCountProvider);
    final pendingViewings = ref.watch(pendingViewingsCountProvider);
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: IndexedStack(
        index: _index,
        children: const [
          PerformanceScreen(),
          LeadsScreen(),
          ViewingsScreen(),
          MyListingsScreen(),
          JobsScreen(),
        ],
      ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: [
          const NavigationDestination(
            icon: Icon(AppIcons.calculator),
            label: 'الرئيسية',
          ),
          NavigationDestination(
            icon: newLeads > 0
                ? Badge(
                    label: Text('$newLeads'),
                    child: const Icon(AppIcons.chat),
                  )
                : const Icon(AppIcons.chat),
            label: 'العملاء',
          ),
          NavigationDestination(
            icon: pendingViewings > 0
                ? Badge(
                    label: Text('$pendingViewings'),
                    child: const Icon(AppIcons.calendar),
                  )
                : const Icon(AppIcons.calendar),
            label: 'المعاينات',
          ),
          const NavigationDestination(
            icon: Icon(AppIcons.home),
            label: 'عقاراتي',
          ),
          const NavigationDestination(
            icon: Icon(AppIcons.verified),
            label: 'التوثيق',
          ),
        ],
      ),
    );
  }
}
