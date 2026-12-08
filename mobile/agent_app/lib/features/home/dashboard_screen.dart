import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/auth.dart';
import '../../core/errors.dart';
import '../../core/format.dart';
import '../../shared/widgets/notification_bell.dart';
import '../../shared/widgets/sheets.dart';
import '../../shared/widgets/stat_tile.dart';
import '../../shared/widgets/states.dart';
import '../../shared/widgets/ui.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_sizes.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import '../auth/login_screen.dart';
import '../clients/clients_screen.dart';
import '../jobs/jobs_screen.dart';
import '../leads/pipeline_settings_screen.dart';
import '../mylistings/my_listings_screen.dart';
import '../notifications/badges.dart';
import '../performance/stats_controller.dart';
import '../transfers/transfers_screen.dart';
import 'home_screen.dart';

/// Home: gradient KPI tiles (web dashboard) and the tools that live off the tab bar.
class DashboardScreen extends ConsumerWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(authProvider).asData?.value;
    final async = ref.watch(statsProvider);
    final badges = ref.watch(badgesProvider);
    void tab(int i) => ref.read(homeTabProvider.notifier).state = i;
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('مرحباً${user?.name != null ? '، ${user!.name}' : ''}', style: AppText.title),
            Text(
              user?.isManager == true ? 'بيانات الفريق كاملة' : 'طلباتك ومتابعاتك',
              style: AppText.caption,
            ),
          ],
        ),
        toolbarHeight: kToolbarHeight + Tokens.sMd,
        actions: const [NotificationBell()],
      ),
      body: RefreshIndicator(
        onRefresh: () async {
          await ref.read(statsProvider.notifier).refresh();
          await ref.read(badgesProvider.notifier).refresh();
        },
        child: ListView(
          padding: const EdgeInsets.fromLTRB(Tokens.sLg, Tokens.sSm, Tokens.sLg, Tokens.s3xl),
          children: [
            async.when(
              skipLoadingOnRefresh: true,
              loading: () => const LoadingView(),
              error: (e, _) => ErrorView(message: errorText(e), onRetry: () => ref.read(statsProvider.notifier).refresh(), scrollable: false),
              data: (s) {
                final tiles = <Widget>[
                  StatTile(
                    index: 0,
                    label: 'بانتظار الرد',
                    value: '${s.newLeads}',
                    icon: AppIcons.leads,
                    hint: '${s.leadsToday} طلب جديد اليوم',
                    onTap: () => tab(HomeTab.leads),
                  ),
                  StatTile(
                    index: 1,
                    label: 'متوسط زمن الرد',
                    value: s.avgResponseSeconds == null ? '—' : Fmt.duration(s.avgResponseSeconds!),
                    icon: AppIcons.sla,
                    hint: 'أسرع رد = ترتيب أعلى',
                  ),
                  StatTile(
                    index: 2,
                    label: 'تجاوزت مهلة الرد',
                    value: '${s.overdueSlaLeads}',
                    icon: AppIcons.alert,
                    hint: s.overdueSlaLeads == 0 ? 'لا تأخير' : 'تواصل معهم الآن',
                    onTap: () => tab(HomeTab.leads),
                  ),
                  StatTile(
                    index: 3,
                    label: 'متابعات متأخرة',
                    // same counter as the tab badge (team-wide for managers)
                    value: '${badges.overdueFollowups}',
                    icon: AppIcons.followup,
                    hint: user?.isManager == true ? 'لدى الفريق' : 'من متابعاتك',
                    onTap: () => tab(HomeTab.followups),
                  ),
                  StatTile(
                    index: 0,
                    label: 'عقارات متاحة',
                    value: '${s.activeListings}',
                    icon: AppIcons.listing,
                    hint: '${s.verifiedListings} موثّق',
                    onTap: () => context.push(MyListingsScreen.path),
                  ),
                  StatTile(
                    index: 2,
                    label: 'تحتاج تأكيد التوفّر',
                    value: '${s.staleListings}',
                    icon: AppIcons.time,
                    hint: '${s.needsVerification} بحاجة للتوثيق',
                    onTap: () => context.push(MyListingsScreen.path),
                  ),
                ];
                return LayoutBuilder(
                  builder: (context, c) {
                    final w = (c.maxWidth - Tokens.sMd) / 2;
                    return Wrap(
                      spacing: Tokens.sMd,
                      runSpacing: Tokens.sMd,
                      children: [for (final t in tiles) SizedBox(width: w, child: t)],
                    );
                  },
                );
              },
            ),
            const SectionTitle('أدوات العمل'),
            AppCard(
              padding: const EdgeInsets.symmetric(horizontal: Tokens.sLg, vertical: Tokens.sXs),
              child: Column(
                children: [
                  _Link(icon: AppIcons.clients, label: 'العملاء', onTap: () => context.push(ClientsScreen.path)),
                  const Divider(),
                  _Link(
                    icon: AppIcons.transfer,
                    label: user?.isManager == true ? 'طلبات التحويل (موافقة)' : 'طلبات التحويل',
                    onTap: () => context.push(TransfersScreen.path),
                  ),
                  const Divider(),
                  _Link(icon: AppIcons.home, label: 'عقاراتي', onTap: () => context.push(MyListingsScreen.path)),
                  const Divider(),
                  _Link(icon: AppIcons.verified, label: 'التوثيق الميداني', onTap: () => context.push(JobsScreen.path)),
                  if (user?.isManager == true) ...[
                    const Divider(),
                    _Link(icon: AppIcons.settings, label: 'مراحل خط الصفقات', onTap: () => context.push(PipelineSettingsScreen.path)),
                  ],
                ],
              ),
            ),
            if (badges.unread > 0) ...[
              const SizedBox(height: Tokens.sMd),
              Text('لديك ${badges.unread} إشعاراً غير مقروء.', style: AppText.caption),
            ],
            const SizedBox(height: Tokens.sXl),
            Center(
              child: TextButton.icon(
                onPressed: () async {
                  if (!await confirmAction(context, title: 'تسجيل الخروج', message: 'الخروج من حسابك على هذا الجهاز؟', confirmLabel: 'خروج')) return;
                  await ref.read(authProvider.notifier).signOut();
                  if (context.mounted) context.go(LoginScreen.path);
                },
                icon: const Icon(AppIcons.logout, size: AppSizes.iconSm, color: Tokens.slate),
                label: Text('تسجيل الخروج', style: AppText.body.copyWith(color: Tokens.slate)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Link extends StatelessWidget {
  const _Link({required this.icon, required this.label, required this.onTap});
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: onTap,
    child: ConstrainedBox(
      constraints: const BoxConstraints(minHeight: AppSizes.touch + Tokens.sSm),
      child: Row(
        children: [
          Container(
            width: AppSizes.avatar,
            height: AppSizes.avatar,
            decoration: BoxDecoration(color: AppColors.tint(Tokens.petrol, 0.08), borderRadius: BorderRadius.circular(Tokens.radiusM)),
            // verification keeps brass (hard rule #7)
            child: Icon(icon, size: AppSizes.iconMd, color: icon == AppIcons.verified ? Tokens.brass : Tokens.petrol),
          ),
          const SizedBox(width: Tokens.sMd),
          Expanded(child: Text(label, style: AppText.body.copyWith(fontWeight: FontWeight.w600))),
          const Icon(AppIcons.chevron, size: AppSizes.iconMd, color: Tokens.slate),
        ],
      ),
    ),
  );
}
