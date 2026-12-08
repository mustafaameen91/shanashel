import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/auth.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import '../notifications/notifications_screen.dart';
import 'stats_controller.dart';

class PerformanceScreen extends ConsumerWidget {
  const PerformanceScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final statsAsync = ref.watch(statsProvider);
    final user = ref.watch(authProvider).asData?.value;

    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: const Text('الرئيسية'),
        actions: [
          IconButton(
            icon: const Icon(AppIcons.bell, color: Tokens.ink),
            tooltip: 'الإشعارات',
            onPressed: () => context.push(NotificationsScreen.path),
          ),
        ],
      ),
      body: RefreshIndicator(
        color: Tokens.petrol,
        onRefresh: () => ref.read(statsProvider.notifier).refresh(),
        child: ListView(
          padding: const EdgeInsets.all(Tokens.sLg),
          children: [
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(Tokens.sXl),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(Tokens.radiusL),
                gradient: const LinearGradient(
                  begin: Alignment.topRight,
                  end: Alignment.bottomLeft,
                  colors: [Tokens.petrol, Tokens.petrolDeep],
                ),
                boxShadow: [
                  BoxShadow(
                    color: Tokens.petrolDeep.withValues(alpha: 0.28),
                    blurRadius: 22,
                    offset: const Offset(0, 10),
                  ),
                ],
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'مرحباً${user?.name != null ? '، ${user!.name}' : ''}',
                    style: AppText.displayS.copyWith(color: Colors.white),
                  ),
                  const SizedBox(height: Tokens.sSm),
                  Text(
                    'كلما ردّيت أسرع على العملاء، ارتفع تقييمك وظهرت عقاراتك أعلى.',
                    style: AppText.body.copyWith(
                      color: Colors.white.withValues(alpha: 0.85),
                      height: 1.5,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: Tokens.s2xl),
            statsAsync.when(
              data: (s) => _grid(s),
              loading: () => const Padding(
                padding: EdgeInsets.only(top: 80),
                child: Center(
                  child: CircularProgressIndicator(color: Tokens.petrol),
                ),
              ),
              error: (_, _) => Center(
                child: FilledButton(
                  onPressed: () => ref.read(statsProvider.notifier).refresh(),
                  child: const Text('إعادة المحاولة'),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _grid(AgencyStats s) {
    final tiles = [
      _Tile(AppIcons.chat, 'عملاء جدد', '${s.newLeads}', Tokens.flag),
      _Tile(
        AppIcons.time,
        'متوسط الرد',
        _fmtResponse(s.avgResponseSeconds),
        Tokens.petrol,
      ),
      _Tile(AppIcons.bell, 'عملاء اليوم', '${s.leadsToday}', Tokens.petrol),
      _Tile(
        AppIcons.home,
        'عقارات متاحة',
        '${s.activeListings}',
        Tokens.petrol,
      ),
      _Tile(AppIcons.verified, 'موثّقة', '${s.verifiedListings}', Tokens.gain),
      _Tile(
        AppIcons.camera,
        'بحاجة لتوثيق',
        '${s.needsVerification}',
        Tokens.brass,
      ),
      _Tile(
        AppIcons.time,
        'بحاجة لتأكيد التوفّر',
        '${s.staleListings}',
        s.staleListings > 0 ? Tokens.flag : Tokens.slate,
      ),
    ];
    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      mainAxisSpacing: Tokens.sMd,
      crossAxisSpacing: Tokens.sMd,
      childAspectRatio: 1.25,
      children: tiles,
    );
  }

  String _fmtResponse(int? seconds) {
    if (seconds == null) return '—';
    if (seconds < 60) return '$seconds ث';
    if (seconds < 3600) return '${(seconds / 60).round()} د';
    return '${(seconds / 3600).round()} س';
  }
}

class _Tile extends StatelessWidget {
  const _Tile(this.icon, this.label, this.value, this.color);
  final IconData icon;
  final String label;
  final String value;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(Tokens.sLg),
      decoration: BoxDecoration(
        color: Tokens.surface,
        borderRadius: BorderRadius.circular(Tokens.radiusM),
        border: Border.all(color: Tokens.line),
        boxShadow: [
          BoxShadow(
            color: Tokens.petrolDeep.withValues(alpha: 0.05),
            blurRadius: 10,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Container(
            width: 40,
            height: 40,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.12),
              // arched top — echoes the شناشيل window panes
              borderRadius: const BorderRadius.only(
                topLeft: Radius.circular(16),
                topRight: Radius.circular(16),
                bottomLeft: Radius.circular(11),
                bottomRight: Radius.circular(11),
              ),
            ),
            child: Icon(icon, color: color, size: 20),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                value,
                style: AppText.displayS.copyWith(
                  color: Tokens.ink,
                  fontWeight: FontWeight.w800,
                ),
              ),
              Text(label, style: AppText.caption.copyWith(color: Tokens.slate)),
            ],
          ),
        ],
      ),
    );
  }
}
