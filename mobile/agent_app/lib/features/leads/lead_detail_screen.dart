import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/auth.dart';
import '../../core/errors.dart';
import '../../core/format.dart';
import '../../shared/widgets/sheets.dart';
import '../../shared/widgets/sla_bar.dart';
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
import 'lead.dart';
import 'lead_actions.dart';
import 'leads_controller.dart';

/// Lead page: contact, SLA, stage, deal fields, follow-ups and the full timeline.
class LeadDetailScreen extends ConsumerWidget {
  const LeadDetailScreen({super.key, required this.id});
  final String id;

  static const pathPattern = '/leads/:id';
  static String pathFor(String id) => '/leads/$id';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(leadDetailProvider(id));
    final user = ref.watch(authProvider).asData?.value;
    final d = async.asData?.value;
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: SubPageHeader(
        title: d?.lead.client.name ?? 'الطلب',
        // LRI…PDI keeps the phone LTR inside the RTL line.
        subtitle: (d?.lead.client.phone ?? '').isEmpty ? null : '\u2066${Fmt.phone(d!.lead.client.phone)}\u2069',
        actions: [if (d != null) _Menu(detail: d, isManager: user?.isManager == true)],
      ),
      floatingActionButton: d == null
          ? null
          : FloatingActionButton.extended(
              onPressed: () => showAddActivitySheet(context, ref, leadId: id),
              icon: const Icon(AppIcons.add),
              label: const Text('نشاط'),
            ),
      body: async.when(
        skipLoadingOnRefresh: true,
        skipLoadingOnReload: true,
        loading: () => const LoadingView(),
        error: (e, _) => ErrorView(message: errorText(e), onRetry: () => ref.invalidate(leadDetailProvider(id))),
        data: (d) => RefreshIndicator(
          onRefresh: () => ref.refresh(leadDetailProvider(id).future),
          child: _Body(detail: d, showAgent: user?.isManager == true),
        ),
      ),
    );
  }
}

class _Menu extends ConsumerWidget {
  const _Menu({required this.detail, required this.isManager});
  final LeadDetail detail;
  final bool isManager;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = detail.lead;
    return PopupMenuButton<String>(
      tooltip: 'إجراءات',
      borderRadius: BorderRadius.circular(Tokens.radiusFull),
      child: const HeaderAction(icon: AppIcons.more, tooltip: 'إجراءات'),
      onSelected: (v) {
        switch (v) {
          case 'edit':
            showEditLeadSheet(context, ref, LeadEditSeed.of(l));
          case 'lost':
            markLostFlow(context, ref, leadId: l.id, track: l.track);
          case 'transfer':
            showTransferSheet(context, ref, leadId: l.id, track: l.track, currentAgentId: l.assignedAgentId);
          case 'assign':
            showAssignSheet(context, ref, leadId: l.id, track: l.track, currentAgentId: l.assignedAgentId);
          case 'client':
            context.push(ClientScreen.pathFor(l.client.id));
        }
      },
      itemBuilder: (_) => [
        const PopupMenuItem(value: 'edit', child: Text('تعديل الطلب')),
        if (!l.isClosed) const PopupMenuItem(value: 'lost', child: Text('تسجيل كخسارة')),
        if (!l.isClosed && l.assignedAgentId != null && detail.pendingTransfer == null)
          const PopupMenuItem(value: 'transfer', child: Text('طلب تحويل لموظف آخر')),
        if (isManager) const PopupMenuItem(value: 'assign', child: Text('إعادة إسناد')),
        if (l.client.id.isNotEmpty) const PopupMenuItem(value: 'client', child: Text('ملف العميل')),
      ],
    );
  }
}

class _Body extends ConsumerStatefulWidget {
  const _Body({required this.detail, required this.showAgent});
  final LeadDetail detail;
  final bool showAgent;
  @override
  ConsumerState<_Body> createState() => _BodyState();
}

class _BodyState extends ConsumerState<_Body> {
  bool _responding = false;

  @override
  Widget build(BuildContext context) {
    final d = widget.detail;
    final l = d.lead;
    final stage = l.stage;
    final pt = d.pendingTransfer;
    final followUps = d.openFollowUps;
    return ListView(
      padding: const EdgeInsets.fromLTRB(Tokens.sLg, Tokens.sSm, Tokens.sLg, Tokens.s4xl * 2),
      children: [
        AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  InitialAvatar(l.client.name, size: AppSizes.avatar + 8),
                  const SizedBox(width: Tokens.sMd),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(l.client.name, style: AppText.bodyL.copyWith(fontWeight: FontWeight.w700)),
                        if (l.client.phone.isNotEmpty) Ltr(Fmt.phone(l.client.phone), style: AppText.caption),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: Tokens.sMd),
              Wrap(
                spacing: Tokens.sXs,
                runSpacing: Tokens.sXs,
                children: [
                  ToneBadge('مسار ${trackLabel(l.track)}', Tokens.slate),
                  ToneBadge(leadSources[l.source] ?? l.source, Tokens.slate, icon: AppIcons.source),
                  if (widget.showAgent || l.assignedAgentName != null)
                    ToneBadge(l.assignedAgentName ?? 'غير مُسند', Tokens.petrol, icon: AppIcons.user),
                ],
              ),
              if (l.client.phone.isNotEmpty) ...[
                const SizedBox(height: Tokens.sMd),
                ContactButtons(name: l.client.name, phone: l.client.phone),
              ],
            ],
          ),
        ),
        if (l.reassignmentCount >= 2) ...[
          const SizedBox(height: Tokens.sMd),
          _Banner(icon: AppIcons.alert, color: Tokens.flag, text: 'حُوّل هذا الطلب ${l.reassignmentCount} مرات وقد يحتاج إلى مراجعة.'),
        ],
        if (pt != null) ...[
          const SizedBox(height: Tokens.sMd),
          _Banner(
            icon: AppIcons.transfer,
            color: Tokens.amber,
            text: 'طلب تحويل بانتظار موافقة الإدارة ← ${pt.toName}',
            action: pt.canCancel
                ? TextButton(
                    onPressed: () => guarded(
                      context,
                      () => LeadApi(ref).transferDecision(pt.id, 'cancel', leadId: l.id),
                      success: 'أُلغي طلب التحويل',
                    ),
                    child: const Text('إلغاء'),
                  )
                : null,
          ),
        ],
        if (l.isNew) ...[
          const SizedBox(height: Tokens.sMd),
          AppCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text('لم يُتواصل مع العميل بعد', style: AppText.body.copyWith(fontWeight: FontWeight.w700)),
                const SizedBox(height: Tokens.sSm),
                if (l.slaDueAtMillis != null) SlaBar(startMillis: l.createdAtMillis, dueMillis: l.slaDueAtMillis!),
                const SizedBox(height: Tokens.sMd),
                GradientButton(
                  label: 'تم التواصل',
                  icon: AppIcons.check,
                  loading: _responding,
                  onPressed: () async {
                    setState(() => _responding = true);
                    await guarded(context, () => LeadApi(ref).respond(l.id), success: 'سُجّل وقت الرد');
                    if (mounted) setState(() => _responding = false);
                  },
                ),
              ],
            ),
          ),
        ],
        const SizedBox(height: Tokens.sMd),
        AppCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Text('المرحلة', style: AppText.caption),
                  const Spacer(),
                  StarsRow(
                    stars: l.stars,
                    onChanged: (v) => guarded(context, () => LeadApi(ref).patch(l.id, {'stars': v})),
                  ),
                ],
              ),
              Row(
                children: [
                  if (stage != null) Dot(stage.color, size: AppSizes.dot + 2),
                  const SizedBox(width: Tokens.sSm),
                  Expanded(child: Text(stage?.name ?? '—', style: AppText.bodyL.copyWith(fontWeight: FontWeight.w700))),
                  SoftButton(
                    label: 'نقل',
                    icon: AppIcons.board,
                    onPressed: () => showStagePicker(context, ref, leadId: l.id, track: l.track, currentStageId: l.stageId),
                  ),
                ],
              ),
              if (l.isClosed && l.lostReason != null) IconLine(AppIcons.lost, 'سبب الخسارة: ${l.lostReason}', color: Tokens.flag, maxLines: 3),
            ],
          ),
        ),
        SectionTitle(
          'تفاصيل الصفقة',
          trailing: TextButton.icon(
            onPressed: () => showEditLeadSheet(context, ref, LeadEditSeed.of(l)),
            icon: const Icon(AppIcons.edit, size: AppSizes.iconSm),
            label: const Text('تعديل'),
          ),
        ),
        AppCard(
          child: Column(
            children: [
              InfoRow(l.track == 'RENT' ? 'القيمة الشهرية' : 'قيمة الصفقة', l.valueIqd == null ? '—' : Fmt.iqd(l.valueIqd!)),
              InfoRow('الميزانية', l.budgetIqd == null ? '—' : Fmt.iqd(l.budgetIqd!)),
              InfoRow('الإغلاق المتوقع', l.expectedClose?.replaceAll('-', '/') ?? '—', ltr: l.expectedClose != null),
              InfoRow('المشروع', l.projectName ?? '—'),
              if (l.listingRef.isNotEmpty) InfoRow('الإعلان', '${l.listingTitle} · ${l.listingRef}'),
              InfoRow('الاهتمام', l.interest ?? '—'),
              InfoRow('تاريخ الطلب', Fmt.dateTime(l.createdAtMillis), ltr: true),
              if (l.responseTimeSeconds != null) InfoRow('زمن أول رد', Fmt.duration(l.responseTimeSeconds!)),
            ],
          ),
        ),
        if (followUps.isNotEmpty) ...[
          const SectionTitle('متابعات مفتوحة'),
          for (final a in followUps)
            Padding(
              padding: const EdgeInsets.only(bottom: Tokens.sSm),
              child: FollowUpTile(activity: a, leadId: l.id),
            ),
        ],
        SectionTitle('سجل النشاط', trailing: Text('${d.timeline.length}', style: AppText.caption)),
        if (d.timeline.isEmpty)
          const EmptyView(icon: AppIcons.note, title: 'لا نشاط بعد', subtitle: 'أضف ملاحظة أو سجّل اتصالاً.', scrollable: false)
        else
          AppCard(
            padding: const EdgeInsets.symmetric(horizontal: Tokens.sLg, vertical: Tokens.sSm),
            child: Column(
              children: [
                for (var i = 0; i < d.timeline.length; i++) ...[
                  if (i > 0) const Divider(),
                  TimelineRow(activity: d.timeline[i]),
                ],
              ],
            ),
          ),
      ],
    );
  }
}

class _Banner extends StatelessWidget {
  const _Banner({required this.icon, required this.color, required this.text, this.action});
  final IconData icon;
  final Color color;
  final String text;
  final Widget? action;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: Tokens.sMd, vertical: Tokens.sSm),
    decoration: BoxDecoration(
      color: AppColors.tint(color, 0.08),
      borderRadius: BorderRadius.circular(Tokens.radiusL),
      border: Border.all(color: AppColors.tint(color, 0.3)),
    ),
    child: Row(
      children: [
        Icon(icon, size: AppSizes.iconMd, color: color),
        const SizedBox(width: Tokens.sSm),
        Expanded(child: Text(text, style: AppText.caption.copyWith(color: Tokens.ink, fontWeight: FontWeight.w600))),
        ?action,
      ],
    ),
  );
}

/// One timeline entry (icon by type, author, time, body).
class TimelineRow extends StatelessWidget {
  const TimelineRow({super.key, required this.activity});
  final Activity activity;

  @override
  Widget build(BuildContext context) {
    final a = activity;
    final system = a.type == 'STAGE_CHANGE' || a.type == 'ASSIGNMENT' || a.type == 'SYSTEM';
    final color = system ? Tokens.slate : Tokens.petrol;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: Tokens.sSm),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: AppSizes.touch - 12,
            height: AppSizes.touch - 12,
            decoration: BoxDecoration(color: AppColors.tint(color, 0.1), shape: BoxShape.circle),
            child: Icon(activityIcon(a.type), size: AppSizes.iconSm, color: color),
          ),
          const SizedBox(width: Tokens.sMd),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Text(activityLabel(a.type), style: AppText.caption.copyWith(color: color, fontWeight: FontWeight.w700)),
                    if (a.authorName != null) Flexible(child: Text(' · ${a.authorName}', maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.caption)),
                    const Spacer(),
                    Text(Fmt.ago(a.createdAtMillis), style: AppText.caption),
                  ],
                ),
                const SizedBox(height: 2),
                Text(
                  a.body,
                  style: AppText.body.copyWith(
                    decoration: a.isFollowUp && a.isDone ? TextDecoration.lineThrough : null,
                    color: a.isFollowUp && a.isDone ? Tokens.slate : Tokens.ink,
                  ),
                ),
                if (a.isFollowUp)
                  IconLine(
                    a.isDone ? AppIcons.done : AppIcons.followup,
                    a.isDone ? 'متابعة منجزة' : 'موعد المتابعة ${Fmt.dateTime(a.dueAtMillis!)}',
                    color: a.isDone ? Tokens.gain : Tokens.petrol,
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Open follow-up with done / undo / reschedule.
class FollowUpTile extends ConsumerWidget {
  const FollowUpTile({super.key, required this.activity, this.leadId, this.title, this.subtitle, this.onOpen});
  final Activity activity;
  final String? leadId;
  final String? title;
  final String? subtitle;
  final VoidCallback? onOpen;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final a = activity;
    final now = DateTime.now().millisecondsSinceEpoch;
    final late = !a.isDone && a.dueAtMillis! < now;
    final color = a.isDone ? Tokens.gain : (late ? Tokens.flag : Tokens.petrol);
    return AppCard(
      onTap: onOpen,
      padding: const EdgeInsets.fromLTRB(Tokens.sSm, Tokens.sSm, Tokens.sMd, Tokens.sSm),
      child: Row(
        children: [
          IconButton(
            tooltip: a.isDone ? 'تراجع' : 'تم',
            onPressed: () async {
              final api = LeadApi.of(context);
              final messenger = ScaffoldMessenger.of(context);
              final lid = leadId ?? a.leadId;
              final ok = await guarded(context, () async {
                await api.setFollowUpDone(a.id, !a.isDone, leadId: lid);
                return true;
              });
              if (ok != true) return;
              messenger
                ..hideCurrentSnackBar()
                ..showSnackBar(SnackBar(
                  content: Text(a.isDone ? 'أُعيد فتح المتابعة' : 'أُنجزت المتابعة'),
                  action: a.isDone
                      ? null
                      : SnackBarAction(label: 'تراجع', onPressed: () => api.setFollowUpDone(a.id, false, leadId: lid)),
                ));
            },
            icon: Icon(a.isDone ? AppIcons.undo : AppIcons.done, color: color),
          ),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (title != null) Text(title!, maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.body.copyWith(fontWeight: FontWeight.w700)),
                Text(
                  a.body,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: (title != null ? AppText.caption : AppText.body).copyWith(
                    decoration: a.isDone ? TextDecoration.lineThrough : null,
                    color: title != null ? Tokens.slate : Tokens.ink,
                  ),
                ),
                Row(
                  children: [
                    Icon(activityIcon(a.type), size: AppSizes.iconXs, color: color),
                    const SizedBox(width: Tokens.sXs),
                    Ltr(Fmt.dateTime(a.dueAtMillis!), style: AppText.caption.copyWith(color: color, fontWeight: FontWeight.w600)),
                    if (subtitle != null) Flexible(child: Text('  ·  $subtitle', maxLines: 1, overflow: TextOverflow.ellipsis, style: AppText.caption)),
                  ],
                ),
              ],
            ),
          ),
          IconButton(
            tooltip: 'إعادة جدولة',
            onPressed: () async {
              final when = await pickDateTime(context, initial: DateTime.fromMillisecondsSinceEpoch(a.dueAtMillis!));
              if (when == null || !context.mounted) return;
              await guarded(context, () => LeadApi(ref).reschedule(a.id, when, leadId: leadId ?? a.leadId), success: 'تغيّر موعد المتابعة');
            },
            icon: const Icon(AppIcons.reschedule, color: Tokens.slate),
          ),
        ],
      ),
    );
  }
}
