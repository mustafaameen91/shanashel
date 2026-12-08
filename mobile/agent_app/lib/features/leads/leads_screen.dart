import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/auth.dart';
import '../../core/errors.dart';
import '../../core/format.dart';
import '../../shared/widgets/notification_bell.dart';
import '../../shared/widgets/segment_tabs.dart';
import '../../shared/widgets/sheets.dart';
import '../../shared/widgets/sla_bar.dart';
import '../../shared/widgets/states.dart';
import '../../shared/widgets/sub_page_header.dart';
import '../../shared/widgets/ui.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_sizes.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import '../whatsapp/whatsapp.dart';
import 'lead.dart';
import 'lead_detail_screen.dart';
import 'leads_controller.dart';

/// Leads inbox: waiting (SLA running) / all open / due follow-ups / closed.
class LeadsScreen extends ConsumerStatefulWidget {
  const LeadsScreen({super.key});
  @override
  ConsumerState<LeadsScreen> createState() => _LeadsScreenState();
}

class _LeadsScreenState extends ConsumerState<LeadsScreen> {
  String _tab = 'waiting';
  String _track = 'ALL';
  String _q = '';

  bool _match(Lead l) {
    if (_track != 'ALL' && l.track != _track) return false;
    if (_q.isEmpty) return true;
    final q = _q.toLowerCase();
    final qd = Fmt.digits(q);
    return l.client.name.toLowerCase().contains(q) ||
        (qd.isNotEmpty && Fmt.digits(l.client.phone).contains(qd)) ||
        l.subject.toLowerCase().contains(q);
  }

  List<Lead> _of(String tab, List<Lead> all) {
    final list = all.where(_match).where((l) => switch (tab) {
      'waiting' => l.isNew,
      'due' => l.followUpDue,
      'closed' => l.isClosed,
      _ => !l.isClosed,
    }).toList();
    int by(int? a, int? b) => (a ?? 1 << 52).compareTo(b ?? 1 << 52);
    switch (tab) {
      case 'waiting':
        list.sort((a, b) => by(a.slaDueAtMillis, b.slaDueAtMillis));
      case 'due':
        list.sort((a, b) => by(a.nextActionAtMillis, b.nextActionAtMillis));
      case 'closed':
        list.sort((a, b) => by(b.closedAtMillis, a.closedAtMillis));
    }
    return list;
  }

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).asData?.value;
    final async = ref.watch(leadsProvider);
    final all = async.asData?.value ?? const <Lead>[];
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: SubPageHeader(
        title: 'الطلبات',
        actions: [
          if ((user?.tracks.length ?? 1) > 1)
            PopupMenuButton<String>(
              tooltip: 'المسار',
              initialValue: _track,
              borderRadius: BorderRadius.circular(Tokens.radiusFull),
              child: HeaderAction(icon: AppIcons.filter, tooltip: 'المسار', active: _track != 'ALL'),
              onSelected: (v) => setState(() => _track = v),
              itemBuilder: (_) => const [
                PopupMenuItem(value: 'ALL', child: Text('كل المسارات')),
                PopupMenuItem(value: 'SALE', child: Text('المبيعات')),
                PopupMenuItem(value: 'RENT', child: Text('الإيجار')),
              ],
            ),
          const NotificationBell(),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(Tokens.sLg, 0, Tokens.sLg, Tokens.sXs),
            child: TextField(
              decoration: const InputDecoration(
                hintText: 'ابحث بالاسم أو الهاتف أو المشروع',
                prefixIcon: Icon(AppIcons.search, size: AppSizes.iconMd),
                isDense: true,
              ),
              onChanged: (v) => setState(() => _q = v.trim()),
            ),
          ),
          SegmentTabs(
            items: [
              (key: 'waiting', label: 'بانتظار الرد', count: _of('waiting', all).length),
              (key: 'all', label: 'المفتوحة', count: _of('all', all).length),
              (key: 'due', label: 'متابعات مستحقة', count: _of('due', all).length),
              (key: 'closed', label: 'المغلقة', count: _of('closed', all).length),
            ],
            value: _tab,
            onChanged: (t) => setState(() => _tab = t),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () => ref.refresh(leadsProvider.future),
              child: async.when(
                skipLoadingOnRefresh: true,
                loading: () => const LoadingView(),
                error: (e, _) => ErrorView(message: errorText(e), onRetry: () => ref.invalidate(leadsProvider)),
                data: (_) {
                  final list = _of(_tab, all);
                  if (list.isEmpty) {
                    return EmptyView(
                      icon: _tab == 'waiting' ? AppIcons.done : AppIcons.leads,
                      title: switch (_tab) {
                        'waiting' => 'لا يوجد عملاء بانتظار الرد',
                        'due' => 'لا متابعات مستحقة اليوم',
                        'closed' => 'لا طلبات مغلقة',
                        _ => 'لا طلبات مفتوحة',
                      },
                      subtitle: _q.isNotEmpty ? 'جرّب بحثاً آخر.' : (_tab == 'waiting' ? 'أحسنت، تم الرد على الجميع.' : null),
                    );
                  }
                  return ListView.separated(
                    padding: const EdgeInsets.fromLTRB(Tokens.sLg, Tokens.sSm, Tokens.sLg, Tokens.s3xl),
                    itemCount: list.length,
                    separatorBuilder: (_, _) => const SizedBox(height: Tokens.sMd),
                    itemBuilder: (_, i) => LeadTile(key: ValueKey(list[i].id), lead: list[i], showAgent: user?.isManager == true),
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

/// Lead row used by the inbox and the client profile.
class LeadTile extends ConsumerStatefulWidget {
  const LeadTile({super.key, required this.lead, this.showAgent = false});
  final Lead lead;
  final bool showAgent;
  @override
  ConsumerState<LeadTile> createState() => _LeadTileState();
}

class _LeadTileState extends ConsumerState<LeadTile> {
  bool _busy = false;

  @override
  Widget build(BuildContext context) {
    final l = widget.lead;
    final stage = l.stage;
    return AppCard(
      onTap: () => context.push(LeadDetailScreen.pathFor(l.id)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              InitialAvatar(l.client.name),
              const SizedBox(width: Tokens.sMd),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(l.client.name, maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.body.copyWith(fontWeight: FontWeight.w700)),
                    if (l.client.phone.isNotEmpty) Ltr(Fmt.phone(l.client.phone), style: AppText.caption),
                  ],
                ),
              ),
              if (l.client.phone.isNotEmpty) ContactButtons(name: l.client.name, phone: l.client.phone, compact: true),
            ],
          ),
          const SizedBox(height: Tokens.sSm),
          Wrap(
            spacing: Tokens.sXs,
            runSpacing: Tokens.sXs,
            children: [
              if (stage != null) ToneBadge(stage.name, stage.color),
              ToneBadge(trackLabel(l.track), Tokens.slate),
              if (l.reassignmentCount >= 2) ToneBadge('حُوّل ${l.reassignmentCount} مرات', Tokens.flag, icon: AppIcons.transfer),
            ],
          ),
          if (l.subject.isNotEmpty) IconLine(AppIcons.project, l.subject),
          if (l.valueIqd != null)
            IconLine(AppIcons.money, l.track == 'RENT' ? '${Fmt.iqdShort(l.valueIqd!)} شهرياً' : Fmt.iqdShort(l.valueIqd!), color: Tokens.petrolDeep),
          if (widget.showAgent) IconLine(AppIcons.user, l.assignedAgentName ?? 'غير مُسند'),
          if (l.nextActionAtMillis != null && !l.isClosed)
            IconLine(
              AppIcons.followup,
              '${l.nextActionNote ?? 'متابعة'} · ${Fmt.ago(l.nextActionAtMillis!)}',
              color: l.followUpDue ? Tokens.amber : Tokens.petrol,
            ),
          if (l.isClosed && l.lostReason != null) IconLine(AppIcons.lost, l.lostReason!, color: Tokens.flag),
          if (l.isNew) ...[
            const SizedBox(height: Tokens.sMd),
            if (l.slaDueAtMillis != null) SlaBar(startMillis: l.createdAtMillis, dueMillis: l.slaDueAtMillis!)
            else Text('بانتظار الرد · ${Fmt.ago(l.createdAtMillis)}', style: AppText.caption.copyWith(color: Tokens.amber)),
            const SizedBox(height: Tokens.sSm),
            GradientButton(
              label: 'تم التواصل',
              icon: AppIcons.check,
              loading: _busy,
              onPressed: () async {
                setState(() => _busy = true);
                await guarded(context, () => LeadApi(ref).respond(l.id), success: 'سُجّل وقت الرد');
                if (mounted) setState(() => _busy = false);
              },
            ),
          ] else if (l.responseTimeSeconds != null && !l.isClosed)
            IconLine(AppIcons.check, 'تم الرد خلال ${Fmt.duration(l.responseTimeSeconds!)}', color: Tokens.gain),
        ],
      ),
    );
  }
}
