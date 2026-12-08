import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/errors.dart';
import '../../core/format.dart';
import '../../shared/widgets/sheets.dart';
import '../../shared/widgets/states.dart';
import '../../shared/widgets/sub_page_header.dart';
import '../../shared/widgets/ui.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_sizes.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import '../home/home_screen.dart';
import '../leads/lead_detail_screen.dart';
import '../mylistings/my_listings_screen.dart';
import '../transfers/transfers_screen.dart';
import 'notifications_controller.dart';

class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});
  static const String path = '/notifications';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(notificationsProvider);
    final hasUnread = async.asData?.value.any((n) => !n.isRead) ?? false;
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: SubPageHeader(
        title: 'الإشعارات',
        actions: [
          if (hasUnread)
            HeaderAction(
              onPressed: () => guarded(context, () => ref.read(notificationsProvider.notifier).markAllRead(), success: 'عُلّم الكل كمقروء'),
              icon: AppIcons.markRead,
              tooltip: 'قراءة الكل',
              label: 'قراءة الكل',
            ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => ref.read(notificationsProvider.notifier).refresh(),
        child: async.when(
          skipLoadingOnRefresh: true,
          skipLoadingOnReload: true,
          loading: () => const LoadingView(),
          error: (e, _) => ErrorView(message: errorText(e), onRetry: () => ref.read(notificationsProvider.notifier).refresh()),
          data: (items) => items.isEmpty
              ? const EmptyView(icon: AppIcons.bell, title: 'لا توجد إشعارات', subtitle: 'تصلك هنا الطلبات الجديدة والتحويلات والمتابعات.')
              : ListView.separated(
                  padding: const EdgeInsets.fromLTRB(Tokens.sLg, Tokens.sSm, Tokens.sLg, Tokens.s3xl),
                  itemCount: items.length,
                  separatorBuilder: (_, _) => const SizedBox(height: Tokens.sSm),
                  itemBuilder: (_, i) => _Tile(n: items[i]),
                ),
        ),
      ),
    );
  }
}

({IconData icon, Color color}) _look(String type) => switch (type) {
  'lead' => (icon: AppIcons.leads, color: Tokens.petrol),
  'alert' => (icon: AppIcons.alert, color: Tokens.flag),
  'followup' => (icon: AppIcons.followup, color: Tokens.amber),
  'sale' => (icon: AppIcons.sale, color: Tokens.gain),
  'transfer' => (icon: AppIcons.transfer, color: Tokens.petrolDeep),
  'viewing' => (icon: AppIcons.viewing, color: Tokens.petrol),
  // brass stays verification-only (hard rule #7)
  'verified' => (icon: AppIcons.verified, color: Tokens.brass),
  'rejected' => (icon: AppIcons.flag, color: Tokens.flag),
  'listing' => (icon: AppIcons.listing, color: Tokens.petrol),
  _ => (icon: AppIcons.bell, color: Tokens.slate),
};

class _Tile extends ConsumerWidget {
  const _Tile({required this.n});
  final AgentNotification n;

  void _open(BuildContext context, WidgetRef ref) {
    if (!n.isRead) ref.read(notificationsProvider.notifier).markRead(n.id).ignore();
    final id = n.entityId;
    switch (n.entityType) {
      case 'lead' when id != null:
        context.push(LeadDetailScreen.pathFor(id));
      case 'transfer':
        context.push(TransfersScreen.path);
      case 'viewing':
        ref.read(homeTabProvider.notifier).state = HomeTab.viewings;
        context.go(HomeScreen.path);
      case 'activity':
        ref.read(homeTabProvider.notifier).state = HomeTab.followups;
        context.go(HomeScreen.path);
      case 'listing':
        context.push(MyListingsScreen.path);
      case 'sale':
        toast(context, 'مسودات البيع يكملها المحاسب من لوحة التحكم.');
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final look = _look(n.type);
    return AppCard(
      padding: const EdgeInsets.all(Tokens.sMd),
      borderColor: n.isRead ? null : AppColors.tint(Tokens.petrol, 0.35),
      onTap: () => _open(context, ref),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: AppSizes.avatar,
            height: AppSizes.avatar,
            decoration: BoxDecoration(color: AppColors.tint(look.color, 0.12), shape: BoxShape.circle),
            child: Icon(look.icon, size: AppSizes.iconMd, color: look.color),
          ),
          const SizedBox(width: Tokens.sMd),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        n.title,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: AppText.body.copyWith(fontWeight: n.isRead ? FontWeight.w500 : FontWeight.w700),
                      ),
                    ),
                    if (!n.isRead) const Padding(padding: EdgeInsetsDirectional.only(start: Tokens.sSm), child: Dot(Tokens.petrol)),
                  ],
                ),
                if (n.body.isNotEmpty) Text(n.body, maxLines: 3, overflow: TextOverflow.ellipsis, style: AppText.caption),
                const SizedBox(height: 2),
                Text(Fmt.ago(n.createdAtMillis), style: AppText.caption.copyWith(color: Tokens.slate)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
