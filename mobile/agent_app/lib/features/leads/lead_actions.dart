import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/format.dart';
import '../../shared/widgets/sheets.dart';
import '../../shared/widgets/ui.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_sizes.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import 'agents_controller.dart';
import 'lead.dart';
import 'leads_controller.dart';
import 'pipeline_controller.dart';

/// Shared lead flows used by the board, the inbox and the lead page, so every
/// entry point applies the same rules (won confirm, lost reason, four-eyes transfer).

/// Move to [target]: won asks for confirmation, lost asks for a reason.
/// Returns true when the move went through.
Future<bool> moveLeadFlow(
  BuildContext context,
  WidgetRef ref, {
  required String leadId,
  required String track,
  required LeadStageRef target,
  VoidCallback? optimistic,
}) async {
  String? reason;
  if (target.isWon) {
    final ok = await confirmAction(
      context,
      title: 'تأكيد الفوز',
      message: track == 'SALE'
          ? 'نقل الصفقة إلى «${target.name}»؟ ستُنشأ مسودة بيع للمحاسب.'
          : 'نقل الطلب إلى «${target.name}»؟',
      confirmLabel: 'تأكيد',
    );
    if (!ok) return false;
  } else if (target.isLost) {
    reason = await askLostReason(context);
    if (reason == null) return false;
  }
  if (!context.mounted) return false;
  HapticFeedback.selectionClick();
  optimistic?.call();
  var moved = false;
  final draft = await guarded(context, () async {
    final d = await LeadApi(ref).move(leadId, target.id, lostReason: reason);
    moved = true;
    return d ?? '';
  });
  if (!moved) {
    ref.invalidate(leadDetailProvider(leadId));
    LeadApi(ref).refreshAll(leadId); // revert optimistic state
    return false;
  }
  if (context.mounted) {
    toast(
      context,
      draft != null && draft.isNotEmpty
          ? 'نُقلت المرحلة. أُنشئت مسودة بيع للمحاسب'
          : target.isLost
          ? 'سُجّل الطلب كخسارة'
          : 'نُقل إلى «${target.name}»',
    );
  }
  return true;
}

Future<String?> askLostReason(BuildContext context) => askText(
  context,
  title: 'سبب الخسارة',
  subtitle: 'مطلوب لتقارير الفريق. مثال: السعر أعلى من الميزانية.',
  label: 'السبب',
  confirmLabel: 'تسجيل كخسارة',
  minLength: 2,
  danger: true,
);

/// "Mark lost": moves to the track's lost stage with a reason.
Future<void> markLostFlow(BuildContext context, WidgetRef ref, {required String leadId, required String track}) async {
  final stages = await guarded(context, () => ref.read(pipelineProvider(track).future));
  if (stages == null || !context.mounted) return;
  final lost = stages.where((s) => s.isLost).firstOrNull;
  if (lost == null) {
    toast(context, 'لا توجد مرحلة «خسارة» في هذا المسار.', error: true);
    return;
  }
  await moveLeadFlow(
    context,
    ref,
    leadId: leadId,
    track: track,
    target: LeadStageRef(id: lost.id, name: lost.name, color: lost.color, isWon: false, isLost: true),
  );
}

/// Stage picker (every stage of the lead's track; lost asks for a reason).
Future<void> showStagePicker(
  BuildContext context,
  WidgetRef ref, {
  required String leadId,
  required String track,
  required String? currentStageId,
}) async {
  final target = await showAppSheet<LeadStageRef>(context, (ctx) => Consumer(
    builder: (ctx, r, _) {
      final async = r.watch(pipelineProvider(track));
      return SheetBody(
        title: 'نقل إلى مرحلة',
        subtitle: 'مسار ${trackLabel(track)}',
        children: async.when(
          loading: () => const [Center(child: CircularProgressIndicator())],
          error: (_, _) => [Text('تعذّر تحميل المراحل', style: AppText.caption)],
          data: (stages) => [
            for (final s in stages)
              SheetAction(
                icon: s.isWon ? AppIcons.won : (s.isLost ? AppIcons.lost : AppIcons.stage),
                color: s.isWon ? Tokens.gain : (s.isLost ? Tokens.flag : Tokens.ink),
                label: s.name,
                trailing: s.id == currentStageId
                    ? const Icon(AppIcons.check, size: AppSizes.iconMd, color: Tokens.petrol)
                    : Dot(s.color),
                onTap: s.id == currentStageId
                    ? null
                    : () => Navigator.pop(
                        ctx,
                        LeadStageRef(id: s.id, name: s.name, color: s.color, isDefault: s.isDefault, isWon: s.isWon, isLost: s.isLost),
                      ),
              ),
          ],
        ),
      );
    },
  ));
  if (target == null || !context.mounted) return;
  await moveLeadFlow(context, ref, leadId: leadId, track: track, target: target);
}

/// Fields the edit sheet starts from (built from a Lead or a board card).
class LeadEditSeed {
  const LeadEditSeed({
    required this.leadId,
    this.source,
    this.interest,
    this.budgetIqd,
    this.valueIqd,
    this.expectedClose,
    this.stars = 0,
    this.projectId,
    this.monthly = false,
  });
  final String leadId;
  final String? source;
  final String? interest;
  final num? budgetIqd;
  final num? valueIqd;
  final String? expectedClose;
  final int stars;
  final String? projectId;
  final bool monthly;

  factory LeadEditSeed.of(Lead l) => LeadEditSeed(
    leadId: l.id,
    source: l.source,
    interest: l.interest,
    budgetIqd: l.budgetIqd,
    valueIqd: l.valueIqd,
    expectedClose: l.expectedClose,
    stars: l.stars,
    projectId: l.projectId,
    monthly: l.track == 'RENT',
  );
}

/// Edit lead (source, interest, budget) and deal (value, expected close, stars, project).
/// [dealOnly] = the board's "edit deal" subset.
Future<void> showEditLeadSheet(BuildContext context, WidgetRef ref, LeadEditSeed seed, {bool dealOnly = false}) =>
    showAppSheet<void>(context, (_) => _EditLeadSheet(seed: seed, dealOnly: dealOnly));

class _EditLeadSheet extends ConsumerStatefulWidget {
  const _EditLeadSheet({required this.seed, required this.dealOnly});
  final LeadEditSeed seed;
  final bool dealOnly;
  @override
  ConsumerState<_EditLeadSheet> createState() => _EditLeadSheetState();
}

class _EditLeadSheetState extends ConsumerState<_EditLeadSheet> {
  late String? _source = widget.seed.source;
  late final _interest = TextEditingController(text: widget.seed.interest ?? '');
  late final _budget = TextEditingController(text: widget.seed.budgetIqd?.round().toString() ?? '');
  late final _value = TextEditingController(text: widget.seed.valueIqd?.round().toString() ?? '');
  late String? _close = widget.seed.expectedClose;
  late int _stars = widget.seed.stars;
  late String? _project = widget.seed.projectId;
  bool _saving = false;

  @override
  void dispose() {
    _interest.dispose();
    _budget.dispose();
    _value.dispose();
    super.dispose();
  }

  int? _num(TextEditingController c) {
    final d = c.text.replaceAll(RegExp(r'[^0-9]'), '');
    return d.isEmpty ? null : int.parse(d);
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    final body = <String, dynamic>{
      'valueIqd': _num(_value),
      'expectedClose': _close,
      'stars': _stars,
      'projectId': ?_project,
      if (!widget.dealOnly) ...{
        'source': ?_source,
        'interest': _interest.text.trim().isEmpty ? null : _interest.text.trim(),
        'budgetIqd': _num(_budget),
      },
    };
    final ok = await guarded(context, () async {
      await LeadApi(ref).patch(widget.seed.leadId, body);
      return true;
    }, success: 'حُفظت التعديلات');
    if (!mounted) return;
    setState(() => _saving = false);
    if (ok == true) Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) {
    final projects = ref.watch(projectsProvider);
    final digits = [FilteringTextInputFormatter.digitsOnly];
    return SheetBody(
      title: widget.dealOnly ? 'تعديل الصفقة' : 'تعديل الطلب',
      children: [
        if (!widget.dealOnly) ...[
          DropdownButtonFormField<String>(
            initialValue: leadSources.containsKey(_source) ? _source : null,
            decoration: const InputDecoration(labelText: 'المصدر'),
            items: [for (final e in leadSources.entries) DropdownMenuItem(value: e.key, child: Text(e.value))],
            onChanged: (v) => setState(() => _source = v),
          ),
          const SizedBox(height: Tokens.sMd),
          TextField(
            controller: _interest,
            minLines: 1,
            maxLines: 3,
            decoration: const InputDecoration(labelText: 'الاهتمام', hintText: 'مثال: شقة 3 غرف في المنصور'),
          ),
          const SizedBox(height: Tokens.sMd),
          TextField(
            controller: _budget,
            keyboardType: TextInputType.number,
            inputFormatters: digits,
            textDirection: TextDirection.ltr,
            decoration: const InputDecoration(labelText: 'الميزانية (د.ع)'),
          ),
          const SizedBox(height: Tokens.sMd),
        ],
        TextField(
          controller: _value,
          keyboardType: TextInputType.number,
          inputFormatters: digits,
          textDirection: TextDirection.ltr,
          decoration: InputDecoration(labelText: widget.seed.monthly ? 'قيمة الصفقة شهرياً (د.ع)' : 'قيمة الصفقة (د.ع)'),
        ),
        const SizedBox(height: Tokens.sMd),
        projects.when(
          loading: () => const LinearProgressIndicator(),
          error: (_, _) => Text('تعذّر تحميل المشاريع', style: AppText.caption),
          data: (list) => DropdownButtonFormField<String>(
            initialValue: list.any((p) => p.id == _project) ? _project : null,
            isExpanded: true,
            decoration: const InputDecoration(labelText: 'المشروع'),
            items: [
              for (final p in list)
                DropdownMenuItem(value: p.id, child: Text('${p.name} · ${p.district}', overflow: TextOverflow.ellipsis)),
            ],
            onChanged: (v) => setState(() => _project = v),
          ),
        ),
        const SizedBox(height: Tokens.sMd),
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                icon: const Icon(AppIcons.calendar, size: AppSizes.iconSm),
                label: Text(_close == null ? 'موعد الإغلاق المتوقع' : _close!.replaceAll('-', '/')),
                onPressed: () async {
                  final d = await pickDateTime(
                    context,
                    dateOnly: true,
                    initial: _close == null ? null : DateTime.tryParse(_close!),
                  );
                  if (d != null) setState(() => _close = Fmt.isoDate(d));
                },
              ),
            ),
            if (_close != null)
              IconButton(
                tooltip: 'مسح الموعد',
                onPressed: () => setState(() => _close = null),
                icon: const Icon(AppIcons.close, size: AppSizes.iconMd),
              ),
          ],
        ),
        const SizedBox(height: Tokens.sSm),
        Row(
          children: [
            Text('الأولوية', style: AppText.body),
            const Spacer(),
            StarsRow(stars: _stars, size: AppSizes.iconLg, onChanged: (v) => setState(() => _stars = v)),
          ],
        ),
        const SizedBox(height: Tokens.sLg),
        GradientButton(label: 'حفظ', icon: AppIcons.check, loading: _saving, onPressed: _save),
      ],
    );
  }
}

/// Four-eyes transfer request: pick an eligible colleague + optional note; a manager approves.
Future<void> showTransferSheet(
  BuildContext context,
  WidgetRef ref, {
  required String leadId,
  required String track,
  required String? currentAgentId,
}) => showAppSheet<void>(context, (_) => _TransferSheet(leadId: leadId, track: track, currentAgentId: currentAgentId));

class _TransferSheet extends ConsumerStatefulWidget {
  const _TransferSheet({required this.leadId, required this.track, required this.currentAgentId});
  final String leadId, track;
  final String? currentAgentId;
  @override
  ConsumerState<_TransferSheet> createState() => _TransferSheetState();
}

class _TransferSheetState extends ConsumerState<_TransferSheet> {
  String? _to;
  final _note = TextEditingController();
  bool _saving = false;

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final agents = ref.watch(agentsProvider(widget.track));
    return SheetBody(
      title: 'طلب تحويل الصفقة',
      subtitle: 'تبقى الصفقة لدى الوكيل الحالي حتى يوافق المدير.',
      children: [
        ...agents.when(
          loading: () => const [Center(child: CircularProgressIndicator())],
          error: (_, _) => [Text('تعذّر تحميل الفريق', style: AppText.caption)],
          data: (list) => [
            for (final a in list.where((a) => a.id != widget.currentAgentId))
              _PersonRow(
                name: a.name ?? 'موظف',
                sub: a.roleLabel,
                selected: _to == a.id,
                onTap: () => setState(() => _to = a.id),
              ),
          ],
        ),
        const SizedBox(height: Tokens.sMd),
        TextField(
          controller: _note,
          maxLength: 1000,
          minLines: 1,
          maxLines: 3,
          decoration: const InputDecoration(labelText: 'ملاحظة للمدير (اختياري)'),
        ),
        const SizedBox(height: Tokens.sSm),
        GradientButton(
          label: 'إرسال الطلب',
          icon: AppIcons.transfer,
          loading: _saving,
          onPressed: _to == null
              ? null
              : () async {
                  setState(() => _saving = true);
                  final msg = await guarded(context, () => LeadApi(ref).requestTransfer(widget.leadId, _to!, _note.text.trim()));
                  if (!context.mounted) return;
                  setState(() => _saving = false);
                  if (msg != null) {
                    Navigator.pop(context);
                    toast(context, msg);
                  }
                },
        ),
      ],
    );
  }
}

/// Managers: reassign to the next in turn (auto), a named person, or nobody.
Future<void> showAssignSheet(
  BuildContext context,
  WidgetRef ref, {
  required String leadId,
  required String track,
  required String? currentAgentId,
}) async {
  final pick = await showAppSheet<String>(context, (ctx) => Consumer(
    builder: (ctx, r, _) {
      final agents = r.watch(agentsProvider(track));
      return SheetBody(
        title: 'إعادة إسناد الطلب',
        subtitle: 'يبدأ عدّاد مهلة الرد من جديد للمسؤول الجديد.',
        children: [
          _PersonRow(name: 'التالي في الدور (تلقائي)', sub: 'التوزيع العادل', icon: AppIcons.auto, selected: false, onTap: () => Navigator.pop(ctx, 'auto')),
          ...agents.when(
            loading: () => const [Center(child: CircularProgressIndicator())],
            error: (_, _) => [Text('تعذّر تحميل الفريق', style: AppText.caption)],
            data: (list) => [
              for (final a in list)
                _PersonRow(
                  name: a.name ?? 'موظف',
                  sub: a.roleLabel,
                  selected: a.id == currentAgentId,
                  onTap: a.id == currentAgentId ? null : () => Navigator.pop(ctx, a.id),
                ),
            ],
          ),
          _PersonRow(name: 'بدون مسؤول', icon: AppIcons.close, selected: currentAgentId == null, onTap: () => Navigator.pop(ctx, '')),
        ],
      );
    },
  ));
  if (pick == null || !context.mounted) return;
  await guarded(context, () => LeadApi(ref).patch(leadId, {'assignedAgentId': pick.isEmpty ? null : pick}), success: 'تمت إعادة الإسناد');
}

class _PersonRow extends StatelessWidget {
  const _PersonRow({required this.name, required this.selected, required this.onTap, this.sub, this.icon});
  final String name;
  final String? sub;
  final bool selected;
  final VoidCallback? onTap;
  final IconData? icon;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tokens.sSm),
    child: Material(
      color: selected ? AppColors.tint(Tokens.petrol, 0.08) : Tokens.paper,
      borderRadius: BorderRadius.circular(AppSizes.controlRadius),
      child: InkWell(
        borderRadius: BorderRadius.circular(AppSizes.controlRadius),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: Tokens.sMd, vertical: Tokens.sSm),
          child: Row(
            children: [
              icon != null
                  ? SizedBox.square(dimension: AppSizes.avatar, child: Icon(icon, size: AppSizes.iconMd, color: Tokens.petrol))
                  : InitialAvatar(name),
              const SizedBox(width: Tokens.sMd),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(name, style: AppText.body.copyWith(fontWeight: FontWeight.w700)),
                    if (sub != null) Text(sub!, style: AppText.caption),
                  ],
                ),
              ),
              if (selected) const Icon(AppIcons.check, size: AppSizes.iconMd, color: Tokens.petrol),
            ],
          ),
        ),
      ),
    ),
  );
}

/// Log an activity (note/call/WhatsApp/meeting/viewing/other) with an optional follow-up date.
Future<void> showAddActivitySheet(BuildContext context, WidgetRef ref, {String? leadId, String? clientId}) =>
    showAppSheet<void>(context, (_) => _ActivitySheet(leadId: leadId, clientId: clientId));

class _ActivitySheet extends ConsumerStatefulWidget {
  const _ActivitySheet({this.leadId, this.clientId});
  final String? leadId, clientId;
  @override
  ConsumerState<_ActivitySheet> createState() => _ActivitySheetState();
}

class _ActivitySheetState extends ConsumerState<_ActivitySheet> {
  String _type = 'NOTE';
  final _body = TextEditingController();
  DateTime? _due;
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    _body.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_body.text.trim().length < 2) {
      setState(() => _error = 'اكتب تفاصيل النشاط');
      return;
    }
    setState(() => _saving = true);
    final ok = await guarded(context, () async {
      await LeadApi(ref).addActivity(
        leadId: widget.leadId,
        clientId: widget.clientId,
        type: _type,
        body: _body.text.trim(),
        dueAt: _due,
      );
      return true;
    }, success: _due == null ? 'سُجّل النشاط' : 'سُجّلت المتابعة');
    if (!mounted) return;
    setState(() => _saving = false);
    if (ok == true) Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) => SheetBody(
    title: 'إضافة نشاط',
    subtitle: 'الاتصال أو الواتساب أو الاجتماع بدون موعد يُسجَّل كأول تواصل.',
    children: [
      Wrap(
        spacing: Tokens.sSm,
        runSpacing: Tokens.sSm,
        children: [
          for (final e in activityTypes.entries)
            ChoiceChip(
              label: Text(e.value),
              avatar: Icon(activityIcon(e.key), size: AppSizes.iconSm, color: _type == e.key ? Tokens.petrol : Tokens.slate),
              selected: _type == e.key,
              onSelected: (_) => setState(() => _type = e.key),
            ),
        ],
      ),
      const SizedBox(height: Tokens.sMd),
      TextField(
        controller: _body,
        autofocus: true,
        minLines: 2,
        maxLines: 6,
        maxLength: 5000,
        decoration: InputDecoration(labelText: 'التفاصيل', errorText: _error),
        onChanged: (_) {
          if (_error != null) setState(() => _error = null);
        },
      ),
      Row(
        children: [
          Expanded(
            child: OutlinedButton.icon(
              icon: const Icon(AppIcons.followup, size: AppSizes.iconSm),
              label: _due == null
                  ? const Text('موعد متابعة (اختياري)')
                  : Ltr(Fmt.dateTime(_due!.millisecondsSinceEpoch)),
              onPressed: () async {
                final d = await pickDateTime(context, initial: _due);
                if (d != null) setState(() => _due = d);
              },
            ),
          ),
          if (_due != null)
            IconButton(
              tooltip: 'إزالة الموعد',
              onPressed: () => setState(() => _due = null),
              icon: const Icon(AppIcons.close, size: AppSizes.iconMd),
            ),
        ],
      ),
      const SizedBox(height: Tokens.sLg),
      GradientButton(label: 'حفظ', icon: AppIcons.check, loading: _saving, onPressed: _save),
    ],
  );
}

IconData activityIcon(String type) => switch (type) {
  'CALL' => AppIcons.call,
  'WHATSAPP' => AppIcons.whatsapp,
  'MEETING' => AppIcons.meeting,
  'VIEWING' => AppIcons.viewing,
  'STAGE_CHANGE' => AppIcons.stage,
  'ASSIGNMENT' => AppIcons.assign,
  'SYSTEM' => AppIcons.system,
  'OTHER' => AppIcons.other,
  _ => AppIcons.note,
};
