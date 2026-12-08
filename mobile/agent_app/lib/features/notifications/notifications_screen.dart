import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../theme/app_icons.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import 'notifications_controller.dart';

class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});
  static const String path = '/notifications';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(notificationsProvider);
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: const Text('الإشعارات'),
      ),
      body: RefreshIndicator(
        color: Tokens.petrol,
        onRefresh: () => ref.read(notificationsProvider.notifier).refresh(),
        child: async.when(
          data: (items) => items.isEmpty
              ? ListView(
                  children: [
                    const SizedBox(height: 160),
                    const Icon(AppIcons.bell, size: 56, color: Tokens.slate),
                    const SizedBox(height: Tokens.sLg),
                    Center(
                      child: Text('لا توجد إشعارات', style: AppText.title),
                    ),
                  ],
                )
              : ListView.separated(
                  padding: const EdgeInsets.all(Tokens.sLg),
                  itemCount: items.length,
                  separatorBuilder: (_, _) =>
                      const SizedBox(height: Tokens.sSm),
                  itemBuilder: (context, i) => _Row(n: items[i]),
                ),
          loading: () => const Center(
            child: CircularProgressIndicator(color: Tokens.petrol),
          ),
          error: (_, _) => Center(
            child: FilledButton(
              onPressed: () =>
                  ref.read(notificationsProvider.notifier).refresh(),
              child: const Text('إعادة المحاولة'),
            ),
          ),
        ),
      ),
    );
  }
}

class _Row extends StatelessWidget {
  const _Row({required this.n});
  final AgentNotification n;

  @override
  Widget build(BuildContext context) {
    final (icon, color) = switch (n.type) {
      'verified' => (AppIcons.verified, Tokens.gain),
      'rejected' => (AppIcons.error, Tokens.flag),
      _ => (AppIcons.chat, Tokens.petrol),
    };
    return Container(
      padding: const EdgeInsets.all(Tokens.sMd),
      decoration: BoxDecoration(
        color: Tokens.surface,
        borderRadius: BorderRadius.circular(Tokens.radiusM),
        border: Border.all(color: Tokens.line),
      ),
      child: Row(
        children: [
          CircleAvatar(
            radius: 20,
            backgroundColor: color.withValues(alpha: 0.12),
            child: Icon(icon, size: 20, color: color),
          ),
          const SizedBox(width: Tokens.sMd),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  n.title,
                  style: AppText.body.copyWith(fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 2),
                Text(n.body, style: AppText.caption, maxLines: 2),
                const SizedBox(height: 2),
                Text(
                  _ago(n.createdAtMillis),
                  style: AppText.micro.copyWith(color: Tokens.slate),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  String _ago(int ms) {
    final d = DateTime.now().difference(
      DateTime.fromMillisecondsSinceEpoch(ms),
    );
    if (d.inMinutes < 1) return 'الآن';
    if (d.inMinutes < 60) return 'منذ ${d.inMinutes} د';
    if (d.inHours < 24) return 'منذ ${d.inHours} س';
    return 'منذ ${d.inDays} يوم';
  }
}
