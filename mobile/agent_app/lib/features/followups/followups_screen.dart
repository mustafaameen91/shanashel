import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/auth.dart';
import '../../core/errors.dart';
import '../../shared/widgets/notification_bell.dart';
import '../../shared/widgets/segment_tabs.dart';
import '../../shared/widgets/states.dart';
import '../../shared/widgets/sub_page_header.dart';
import '../../theme/app_icons.dart';
import '../../theme/tokens.g.dart';
import '../clients/client_screen.dart';
import '../leads/lead_detail_screen.dart';
import 'followups_controller.dart';

/// Follow-ups: overdue / today / upcoming. Done (with undo) and reschedule on each row.
class FollowUpsScreen extends ConsumerStatefulWidget {
  const FollowUpsScreen({super.key});
  @override
  ConsumerState<FollowUpsScreen> createState() => _FollowUpsScreenState();
}

class _FollowUpsScreenState extends ConsumerState<FollowUpsScreen> {
  String _tab = 'overdue';
  String _scope = 'team'; // managers default to the team view (matches the tab badge)

  @override
  Widget build(BuildContext context) {
    final manager = ref.watch(authProvider).asData?.value?.isManager == true;
    final scope = manager ? _scope : 'mine';
    final async = ref.watch(followupsProvider(scope));
    final f = async.asData?.value;
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: SubPageHeader(
        title: 'المتابعات',
        subtitle: manager ? (scope == 'team' ? 'متابعات الفريق' : 'متابعاتي') : null,
        actions: [
          if (manager)
            PopupMenuButton<String>(
              tooltip: 'النطاق',
              initialValue: scope,
              borderRadius: BorderRadius.circular(Tokens.radiusFull),
              child: HeaderAction(icon: AppIcons.clients, tooltip: 'النطاق', active: scope == 'team'),
              onSelected: (v) => setState(() => _scope = v),
              itemBuilder: (_) => const [
                PopupMenuItem(value: 'mine', child: Text('متابعاتي')),
                PopupMenuItem(value: 'team', child: Text('متابعات الفريق')),
              ],
            ),
          const NotificationBell(),
        ],
      ),
      body: Column(
        children: [
          SegmentTabs(
            items: [
              (key: 'overdue', label: 'متأخرة', count: f?.overdue.length),
              (key: 'today', label: 'اليوم', count: f?.today.length),
              (key: 'upcoming', label: 'قادمة', count: f?.upcoming.length),
            ],
            value: _tab,
            onChanged: (t) => setState(() => _tab = t),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () => ref.refresh(followupsProvider(scope).future),
              child: async.when(
                skipLoadingOnRefresh: true,
                skipLoadingOnReload: true,
                loading: () => const LoadingView(),
                error: (e, _) => ErrorView(message: errorText(e), onRetry: () => ref.invalidate(followupsProvider(scope))),
                data: (f) {
                  final list = switch (_tab) { 'today' => f.today, 'upcoming' => f.upcoming, _ => f.overdue };
                  if (list.isEmpty) {
                    return EmptyView(
                      icon: AppIcons.done,
                      title: switch (_tab) { 'today' => 'لا متابعات اليوم', 'upcoming' => 'لا متابعات قادمة', _ => 'لا متابعات متأخرة' },
                      subtitle: 'أضف متابعة من صفحة الطلب مع موعد.',
                    );
                  }
                  return ListView.separated(
                    padding: const EdgeInsets.fromLTRB(Tokens.sLg, Tokens.sSm, Tokens.sLg, Tokens.s3xl),
                    itemCount: list.length,
                    separatorBuilder: (_, _) => const SizedBox(height: Tokens.sSm),
                    itemBuilder: (_, i) {
                      final it = list[i];
                      return FollowUpTile(
                        key: ValueKey(it.activity.id),
                        activity: it.activity,
                        leadId: it.leadId,
                        title: it.client?.name ?? 'متابعة',
                        subtitle: [it.projectName, if (scope == 'team') it.activity.authorName].whereType<String>().join(' · '),
                        onOpen: it.leadId != null
                            ? () => context.push(LeadDetailScreen.pathFor(it.leadId!))
                            : (it.client != null ? () => context.push(ClientScreen.pathFor(it.client!.id)) : null),
                      );
                    },
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }
}
