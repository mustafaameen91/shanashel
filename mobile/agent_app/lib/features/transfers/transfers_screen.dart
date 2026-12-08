import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/api.dart';
import '../../core/auth.dart';
import '../../core/errors.dart';
import '../../core/format.dart';
import '../../shared/widgets/segment_tabs.dart';
import '../../shared/widgets/sheets.dart';
import '../../shared/widgets/states.dart';
import '../../shared/widgets/sub_page_header.dart';
import '../../shared/widgets/ui.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import '../leads/lead.dart';
import '../leads/lead_detail_screen.dart';
import '../leads/leads_controller.dart';

class Transfer {
  const Transfer(this.j);
  final Map<String, dynamic> j;
  String get id => j['id'] as String;
  String get status => j['status'] as String;
  String get leadId => j['leadId'] as String;
  String get track => j['track'] as String? ?? 'SALE';
  String get clientName => (j['client'] as Map<String, dynamic>?)?['name'] as String? ?? 'عميل';
  String get stage => j['stage'] as String? ?? '';
  String? get project => j['project'] as String?;
  num? get value => j['valueIqd'] as num?;
  String get from => j['from'] as String? ?? '';
  String get to => j['to'] as String? ?? '';
  String get requestedBy => j['requestedBy'] as String? ?? '';
  bool get canDecide => j['canDecide'] as bool? ?? false;
  bool get canCancel => j['canCancel'] as bool? ?? false;
  String? get note => j['note'] as String?;
  String? get decisionNote => j['decisionNote'] as String?;
  String? get decidedBy => j['decidedBy'] as String?;
  int get createdAt => j['createdAtMillis'] as int;
}

final transfersProvider = FutureProvider.autoDispose.family<({List<Transfer> items, int pending}), String>((ref, tab) async {
  ref.watch(authProvider);
  final token = ref.read(authProvider.notifier).token;
  if (token == null) return (items: const <Transfer>[], pending: 0);
  final j = await ref.read(apiProvider).get('/api/v1/agency/transfers?tab=$tab', token: token) as Map<String, dynamic>;
  return (
    items: (j['items'] as List).map((e) => Transfer(e as Map<String, dynamic>)).toList(),
    pending: j['pendingCount'] as int? ?? 0,
  );
});

/// Deal transfers (four-eyes): managers approve/reject; requesters can cancel.
class TransfersScreen extends ConsumerStatefulWidget {
  const TransfersScreen({super.key});
  static const path = '/transfers';
  @override
  ConsumerState<TransfersScreen> createState() => _TransfersScreenState();
}

class _TransfersScreenState extends ConsumerState<TransfersScreen> {
  String _tab = 'pending';

  @override
  Widget build(BuildContext context) {
    final manager = ref.watch(authProvider).asData?.value?.isManager == true;
    final async = ref.watch(transfersProvider(_tab));
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: const SubPageHeader(title: 'طلبات تحويل الصفقات'),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(Tokens.sLg, 0, Tokens.sLg, Tokens.sXs),
            child: Text(
              manager
                  ? 'لا تنتقل الصفقة إلى موظف آخر إلا بموافقتك.'
                  : 'طلبات التحويل التي قدّمتها أو تخصّك. يوافق عليها المدير.',
              style: AppText.caption,
            ),
          ),
          SegmentTabs(
            items: [
              (key: 'pending', label: 'بانتظار القرار', count: async.asData?.value.pending),
              (key: 'history', label: 'السجل', count: null),
            ],
            value: _tab,
            onChanged: (t) => setState(() => _tab = t),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () => ref.refresh(transfersProvider(_tab).future),
              child: async.when(
                skipLoadingOnRefresh: true,
                loading: () => const LoadingView(),
                error: (e, _) => ErrorView(message: errorText(e), onRetry: () => ref.invalidate(transfersProvider(_tab))),
                data: (d) => d.items.isEmpty
                    ? EmptyView(
                        icon: AppIcons.transfer,
                        title: _tab == 'pending' ? 'لا طلبات بانتظار القرار' : 'لا طلبات محسومة بعد',
                        subtitle: 'يُقدَّم طلب التحويل من قائمة البطاقة في خط الصفقات أو من صفحة الطلب.',
                      )
                    : ListView.separated(
                        padding: const EdgeInsets.fromLTRB(Tokens.sLg, Tokens.sSm, Tokens.sLg, Tokens.s3xl),
                        itemCount: d.items.length,
                        separatorBuilder: (_, _) => const SizedBox(height: Tokens.sMd),
                        itemBuilder: (_, i) => _TransferCard(t: d.items[i]),
                      ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _TransferCard extends ConsumerWidget {
  const _TransferCard({required this.t});
  final Transfer t;

  Future<void> _act(BuildContext context, WidgetRef ref, String action) async {
    String? note;
    if (action == 'reject') {
      note = await askText(context, title: 'رفض التحويل', label: 'السبب (يصل لمقدّم الطلب)', minLength: 2, danger: true, confirmLabel: 'رفض');
      if (note == null) return;
    } else if (action == 'approve') {
      if (!await confirmAction(context, title: 'الموافقة على التحويل', message: 'تنتقل صفقة ${t.clientName} من ${t.from} إلى ${t.to}.')) return;
    } else if (!await confirmAction(context, title: 'إلغاء الطلب', message: 'سحب طلب التحويل؟', danger: true, confirmLabel: 'إلغاء الطلب')) {
      return;
    }
    if (!context.mounted) return;
    await guarded(
      context,
      () => LeadApi(ref).transferDecision(t.id, action, note: note, leadId: t.leadId),
      success: switch (action) { 'approve' => 'تمت الموافقة وحُوّلت الصفقة', 'reject' => 'رُفض الطلب', _ => 'أُلغي طلب التحويل' },
    );
    ref.invalidate(transfersProvider);
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final (label, color) = switch (t.status) {
      'APPROVED' => ('تمت الموافقة', Tokens.gain),
      'REJECTED' => ('مرفوض', Tokens.flag),
      'CANCELLED' => ('ملغى', Tokens.slate),
      _ => ('بانتظار القرار', Tokens.amber),
    };
    return AppCard(
      onTap: () => context.push(LeadDetailScreen.pathFor(t.leadId)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(child: Text(t.clientName, style: AppText.body.copyWith(fontWeight: FontWeight.w700))),
              ToneBadge(label, color),
            ],
          ),
          Text(
            [trackLabel(t.track), t.stage, ?t.project, if (t.value != null) Fmt.iqdShort(t.value!)].join(' · '),
            style: AppText.caption,
          ),
          const SizedBox(height: Tokens.sSm),
          Row(
            children: [
              Flexible(child: Text(t.from, style: AppText.body.copyWith(fontWeight: FontWeight.w600))),
              const Padding(
                padding: EdgeInsets.symmetric(horizontal: Tokens.sSm),
                child: Icon(AppIcons.forward, color: Tokens.petrol),
              ),
              Flexible(child: Text(t.to, style: AppText.body.copyWith(fontWeight: FontWeight.w600, color: Tokens.petrolDeep))),
            ],
          ),
          IconLine(AppIcons.user, 'طلبه ${t.requestedBy} · ${Fmt.ago(t.createdAt)}'),
          if (t.note != null && t.note!.isNotEmpty) IconLine(AppIcons.note, t.note!, maxLines: 3),
          if (t.decisionNote != null && t.decisionNote!.isNotEmpty)
            IconLine(AppIcons.chat, '${t.decidedBy ?? 'الإدارة'}: ${t.decisionNote}', color: color, maxLines: 3),
          if (t.status == 'PENDING' && (t.canDecide || t.canCancel)) ...[
            const SizedBox(height: Tokens.sMd),
            Row(
              children: [
                if (t.canDecide) ...[
                  Expanded(child: GradientButton(label: 'موافقة', icon: AppIcons.check, onPressed: () => _act(context, ref, 'approve'))),
                  const SizedBox(width: Tokens.sSm),
                  Expanded(child: SoftButton(label: 'رفض', icon: AppIcons.close, color: Tokens.flag, onPressed: () => _act(context, ref, 'reject'))),
                ],
                if (t.canCancel && !t.canDecide)
                  Expanded(child: SoftButton(label: 'إلغاء الطلب', icon: AppIcons.close, color: Tokens.flag, onPressed: () => _act(context, ref, 'cancel'))),
              ],
            ),
            if (t.canDecide && t.canCancel)
              Align(
                alignment: AlignmentDirectional.centerEnd,
                child: TextButton(onPressed: () => _act(context, ref, 'cancel'), child: const Text('إلغاء الطلب')),
              ),
          ],
        ],
      ),
    );
  }
}
