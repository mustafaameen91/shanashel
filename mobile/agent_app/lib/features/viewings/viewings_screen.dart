import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/auth.dart';
import '../../core/errors.dart';
import '../../core/format.dart';
import '../../shared/widgets/notification_bell.dart';
import '../../shared/widgets/segment_tabs.dart';
import '../../shared/widgets/sheets.dart';
import '../../shared/widgets/states.dart';
import '../../shared/widgets/sub_page_header.dart';
import '../../shared/widgets/ui.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_sizes.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import '../clients/client_screen.dart';
import '../whatsapp/whatsapp.dart';
import 'viewing.dart';
import 'viewings_controller.dart';

/// Viewings agenda: today / upcoming / past, with the full status workflow.
class ViewingsScreen extends ConsumerStatefulWidget {
  const ViewingsScreen({super.key});
  @override
  ConsumerState<ViewingsScreen> createState() => _ViewingsScreenState();
}

class _ViewingsScreenState extends ConsumerState<ViewingsScreen> {
  String _tab = 'today';

  static String _bucket(Viewing v) {
    final now = DateTime.now();
    final start = DateTime(now.year, now.month, now.day).millisecondsSinceEpoch;
    final end = start + const Duration(days: 1).inMilliseconds;
    final t = v.requestedAtMillis;
    if (t >= start && t < end) return 'today';
    if (t >= end && !v.isTerminal) return 'upcoming';
    if (t < start && v.isActive) return 'today'; // overdue open viewings stay on today's agenda
    return 'past';
  }

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(viewingsProvider);
    final all = async.asData?.value ?? const <Viewing>[];
    final manager = ref.watch(authProvider).asData?.value?.isManager == true;
    int count(String b) => all.where((v) => _bucket(v) == b).length;
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: const SubPageHeader(title: 'المعاينات', actions: [NotificationBell()]),
      body: Column(
        children: [
          SegmentTabs(
            items: [
              (key: 'today', label: 'اليوم', count: count('today')),
              (key: 'upcoming', label: 'القادمة', count: count('upcoming')),
              (key: 'past', label: 'السابقة', count: null),
            ],
            value: _tab,
            onChanged: (t) => setState(() => _tab = t),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () => ref.read(viewingsProvider.notifier).refresh(),
              child: async.when(
                skipLoadingOnRefresh: true,
                skipLoadingOnReload: true,
                loading: () => const LoadingView(),
                error: (e, _) => ErrorView(message: errorText(e), onRetry: () => ref.read(viewingsProvider.notifier).refresh()),
                data: (_) {
                  final list = all.where((v) => _bucket(v) == _tab).toList();
                  if (_tab == 'past') list.sort((a, b) => b.requestedAtMillis.compareTo(a.requestedAtMillis));
                  if (list.isEmpty) {
                    return EmptyView(
                      icon: AppIcons.viewing,
                      title: switch (_tab) { 'today' => 'لا معاينات اليوم', 'upcoming' => 'لا معاينات قادمة', _ => 'لا معاينات سابقة' },
                      subtitle: 'تصل طلبات المعاينة من تطبيق الباحثين وتظهر هنا.',
                    );
                  }
                  return ListView.separated(
                    padding: const EdgeInsets.fromLTRB(Tokens.sLg, Tokens.sSm, Tokens.sLg, Tokens.s3xl),
                    itemCount: list.length,
                    separatorBuilder: (_, _) => const SizedBox(height: Tokens.sMd),
                    itemBuilder: (_, i) => ViewingCard(key: ValueKey(list[i].id), v: list[i], showAgent: manager),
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

/// A viewing with its actions (used by the agenda and the client profile).
class ViewingCard extends ConsumerWidget {
  const ViewingCard({super.key, required this.v, this.showAgent = false, this.showClient = true});
  final Viewing v;
  final bool showAgent;
  final bool showClient;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final meta = viewingStatusMeta(v.status);
    final tone = AppColors.tone(meta.tone);
    final ctrl = ref.read(viewingsProvider.notifier);
    final name = v.clientName ?? 'العميل';
    return AppCard(
      borderColor: v.isPending ? AppColors.tint(Tokens.amber, 0.5) : null,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: Tokens.sSm, vertical: Tokens.sXs),
                decoration: BoxDecoration(color: AppColors.tint(Tokens.petrol, 0.08), borderRadius: BorderRadius.circular(Tokens.radiusM)),
                child: Column(
                  children: [
                    Ltr(Fmt.time(v.requestedAtMillis), style: AppText.body.copyWith(fontWeight: FontWeight.w700, color: Tokens.petrolDeep)),
                    Ltr(Fmt.date(v.requestedAtMillis).substring(5), style: AppText.caption),
                  ],
                ),
              ),
              const SizedBox(width: Tokens.sMd),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(v.listingTitle, maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.body.copyWith(fontWeight: FontWeight.w700)),
                    Text([v.listingDistrict, v.listingRef].where((s) => s.isNotEmpty).join(' · '), style: AppText.caption),
                  ],
                ),
              ),
              ToneBadge(meta.label, tone),
            ],
          ),
          if (showClient) ...[
            const SizedBox(height: Tokens.sSm),
            Row(
              children: [
                const Icon(AppIcons.user, size: AppSizes.iconSm, color: Tokens.slate),
                const SizedBox(width: Tokens.sXs),
                Expanded(
                  child: InkWell(
                    onTap: v.clientId == null ? null : () => context.push(ClientScreen.pathFor(v.clientId!)),
                    child: Text(name, style: AppText.body.copyWith(fontWeight: FontWeight.w600, color: Tokens.petrolDeep)),
                  ),
                ),
                if (v.seekerPhone != null) ContactButtons(name: name, phone: v.seekerPhone!, compact: true),
              ],
            ),
          ],
          if (showAgent) IconLine(AppIcons.assign, v.assignedAgentName ?? 'غير مُسندة'),
          if (v.note != null && v.note!.isNotEmpty) IconLine(AppIcons.chat, 'ملاحظة العميل: ${v.note}', maxLines: 3),
          if (v.agencyNote != null && v.agencyNote!.isNotEmpty) IconLine(AppIcons.note, 'ملاحظتنا: ${v.agencyNote}', color: Tokens.petrol, maxLines: 3),
          if (v.outcome != null && v.outcome!.isNotEmpty) IconLine(AppIcons.done, 'النتيجة: ${v.outcome}', color: Tokens.gain, maxLines: 3),
          if (!v.isTerminal) ...[
            const SizedBox(height: Tokens.sMd),
            Wrap(
              spacing: Tokens.sSm,
              runSpacing: Tokens.sSm,
              children: [
                if (v.status != 'confirmed')
                  SoftButton(
                    label: 'تأكيد',
                    icon: AppIcons.check,
                    color: Tokens.gain,
                    onPressed: () => guarded(context, () => ctrl.confirm(v.id), success: 'تأكّدت المعاينة'),
                  ),
                if (v.status == 'confirmed') ...[
                  SoftButton(
                    label: 'تمّت',
                    icon: AppIcons.done,
                    color: Tokens.gain,
                    onPressed: () async {
                      final o = await askText(context, title: 'نتيجة المعاينة', label: 'ماذا حدث؟', subtitle: 'تُسجَّل في سجل العميل.', minLength: 3, maxLength: 1000);
                      if (o != null && context.mounted) await guarded(context, () => ctrl.complete(v.id, o), success: 'سُجّلت النتيجة');
                    },
                  ),
                  SoftButton(
                    label: 'لم يحضر',
                    icon: AppIcons.lost,
                    color: Tokens.flag,
                    onPressed: () async {
                      if (await confirmAction(context, title: 'لم يحضر العميل؟', message: 'تُسجَّل المعاينة كـ «لم يحضر».', danger: true) && context.mounted) {
                        await guarded(context, () => ctrl.noShow(v.id), success: 'سُجّل عدم الحضور');
                      }
                    },
                  ),
                ],
                SoftButton(
                  label: 'تغيير الموعد',
                  icon: AppIcons.reschedule,
                  onPressed: () async {
                    final when = await pickDateTime(context, initial: DateTime.fromMillisecondsSinceEpoch(v.requestedAtMillis));
                    if (when == null || !context.mounted) return;
                    final note = await askText(context, title: 'ملاحظة للعميل', label: 'سبب تغيير الموعد', minLength: 3, maxLength: 500, confirmLabel: 'تغيير الموعد');
                    if (note != null && context.mounted) await guarded(context, () => ctrl.reschedule(v.id, when, note), success: 'تغيّر الموعد');
                  },
                ),
                if (v.status != 'confirmed')
                  SoftButton(
                    label: 'رفض',
                    icon: AppIcons.close,
                    color: Tokens.flag,
                    onPressed: () async {
                      final r = await askText(context, title: 'رفض طلب المعاينة', label: 'السبب (يظهر للعميل)', minLength: 3, maxLength: 500, danger: true, confirmLabel: 'رفض');
                      if (r != null && context.mounted) await guarded(context, () => ctrl.reject(v.id, r), success: 'رُفض الطلب');
                    },
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
