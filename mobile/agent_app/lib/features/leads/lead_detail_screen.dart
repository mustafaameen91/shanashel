import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../theme/app_icons.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import 'assign_picker.dart';
import 'lead.dart';
import 'leads_controller.dart';
import 'pipeline_controller.dart';
import 'stage_picker.dart';

/// Full lead view: contact, stage, assignment, follow-up, and notes timeline.
class LeadDetailScreen extends ConsumerStatefulWidget {
  const LeadDetailScreen({super.key, required this.id, this.initial});
  final String id;
  final Lead? initial;

  static const pathPattern = '/lead/:id';
  static String pathFor(String id) => '/lead/$id';

  @override
  ConsumerState<LeadDetailScreen> createState() => _LeadDetailScreenState();
}

class _LeadDetailScreenState extends ConsumerState<LeadDetailScreen> {
  final _noteCtrl = TextEditingController();
  bool _sending = false;

  @override
  void dispose() {
    _noteCtrl.dispose();
    super.dispose();
  }

  Future<void> _sendNote() async {
    final body = _noteCtrl.text.trim();
    if (body.isEmpty) return;
    setState(() => _sending = true);
    await addLeadNote(ref, widget.id, body);
    _noteCtrl.clear();
    if (mounted) setState(() => _sending = false);
  }

  Future<void> _launch(Lead lead, Uri uri) async {
    await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (lead.isNew) {
      await ref.read(leadsProvider.notifier).markResponded(lead.id);
      ref.invalidate(leadDetailProvider(widget.id));
    }
  }

  @override
  Widget build(BuildContext context) {
    final detail = ref.watch(leadDetailProvider(widget.id));
    final stages = ref.watch(pipelineProvider).asData?.value ?? const [];

    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: const Text('تفاصيل العميل'),
      ),
      body: detail.when(
        loading: () {
          final l = widget.initial;
          if (l == null) {
            return const Center(
              child: CircularProgressIndicator(color: Tokens.petrol),
            );
          }
          return _Body(
            lead: l,
            notes: const [],
            stages: stages,
            onLaunch: _launch,
            noteCtrl: _noteCtrl,
            sending: _sending,
            onSend: _sendNote,
            loadingNotes: true,
          );
        },
        error: (_, _) => Center(
          child: FilledButton(
            onPressed: () => ref.invalidate(leadDetailProvider(widget.id)),
            child: const Text('إعادة المحاولة'),
          ),
        ),
        data: (d) => _Body(
          lead: d.lead,
          notes: d.notes,
          stages: stages,
          onLaunch: _launch,
          noteCtrl: _noteCtrl,
          sending: _sending,
          onSend: _sendNote,
          loadingNotes: false,
        ),
      ),
    );
  }
}

class _Body extends ConsumerWidget {
  const _Body({
    required this.lead,
    required this.notes,
    required this.stages,
    required this.onLaunch,
    required this.noteCtrl,
    required this.sending,
    required this.onSend,
    required this.loadingNotes,
  });

  final Lead lead;
  final List<LeadNote> notes;
  final List stages;
  final Future<void> Function(Lead, Uri) onLaunch;
  final TextEditingController noteCtrl;
  final bool sending;
  final VoidCallback onSend;
  final bool loadingNotes;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final phone = lead.seekerPhone;
    final stageColor = lead.stage?.color ?? Tokens.slate;
    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.all(Tokens.sLg),
            children: [
              // Stage banner
              Container(
                padding: const EdgeInsets.all(Tokens.sLg),
                decoration: BoxDecoration(
                  color: stageColor.withValues(alpha: 0.10),
                  borderRadius: BorderRadius.circular(Tokens.radiusM),
                  border: Border.all(color: stageColor.withValues(alpha: 0.4)),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 12,
                      height: 12,
                      decoration: BoxDecoration(
                        color: stageColor,
                        shape: BoxShape.circle,
                      ),
                    ),
                    const SizedBox(width: Tokens.sSm),
                    Text(
                      lead.stage?.name ?? 'بدون مرحلة',
                      style: AppText.body.copyWith(
                        fontWeight: FontWeight.w700,
                        color: stageColor,
                      ),
                    ),
                    const Spacer(),
                    TextButton.icon(
                      onPressed: () =>
                          showStagePicker(context, ref, lead, stages.cast()),
                      icon: const Icon(AppIcons.board, size: 18),
                      label: const Text('نقل'),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: Tokens.sLg),

              Text(lead.listingTitle, style: AppText.title),
              const SizedBox(height: 4),
              Text(
                '${lead.listingDistrict} · ${lead.listingRef}',
                style: AppText.caption.copyWith(color: Tokens.slate),
              ),
              const SizedBox(height: Tokens.sLg),

              // Response status
              if (lead.responseTimeSeconds != null)
                _InfoLine(
                  AppIcons.check,
                  'تم الرد خلال ${_dur(lead.responseTimeSeconds!)}',
                  Tokens.gain,
                )
              else
                _InfoLine(
                  AppIcons.time,
                  'لم يتم الرد بعد · ${_ago(lead.createdAtMillis)}',
                  Tokens.flag,
                ),
              const SizedBox(height: Tokens.sMd),
              _AssignTile(lead: lead),

              const SizedBox(height: Tokens.sLg),

              // Contact
              if (phone != null)
                Row(
                  children: [
                    Expanded(
                      child: _ContactBtn(
                        AppIcons.call,
                        'اتصال',
                        Tokens.petrol,
                        () => onLaunch(lead, Uri.parse('tel:$phone')),
                      ),
                    ),
                    const SizedBox(width: Tokens.sSm),
                    Expanded(
                      child: _ContactBtn(
                        AppIcons.whatsapp,
                        'واتساب',
                        Tokens.gain,
                        () => onLaunch(
                          lead,
                          Uri.parse(
                            'https://wa.me/${phone.replaceAll(RegExp(r'[^0-9]'), '')}',
                          ),
                        ),
                      ),
                    ),
                  ],
                )
              else
                Text(
                  'لا يوجد رقم للمتصل (تواصل مجهول)',
                  style: AppText.caption.copyWith(color: Tokens.slate),
                ),

              const SizedBox(height: Tokens.sLg),
              _FollowUpCard(lead: lead),

              const SizedBox(height: Tokens.sLg),
              Row(
                children: [
                  const Icon(AppIcons.note, size: 18, color: Tokens.slate),
                  const SizedBox(width: Tokens.sSm),
                  Text(
                    'الملاحظات',
                    style: AppText.body.copyWith(fontWeight: FontWeight.w700),
                  ),
                ],
              ),
              const SizedBox(height: Tokens.sSm),
              if (loadingNotes)
                const Padding(
                  padding: EdgeInsets.all(Tokens.sLg),
                  child: Center(
                    child: CircularProgressIndicator(color: Tokens.petrol),
                  ),
                )
              else if (notes.isEmpty)
                Text(
                  'لا توجد ملاحظات بعد — دوّن تفاصيل كل متابعة هنا.',
                  style: AppText.caption.copyWith(color: Tokens.slate),
                )
              else
                ...notes.map((n) => _NoteBubble(note: n)),
            ],
          ),
        ),
        _NoteComposer(ctrl: noteCtrl, sending: sending, onSend: onSend),
      ],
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

  String _dur(int s) {
    if (s < 60) return '$s ث';
    if (s < 3600) return '${(s / 60).round()} د';
    return '${(s / 3600).round()} س';
  }
}

class _AssignTile extends ConsumerWidget {
  const _AssignTile({required this.lead});
  final Lead lead;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final assigned = lead.assignedAgentName != null;
    return Material(
      color: Tokens.surface,
      borderRadius: BorderRadius.circular(Tokens.radiusM),
      child: InkWell(
        borderRadius: BorderRadius.circular(Tokens.radiusM),
        onTap: () => showAssignPicker(context, ref, lead),
        child: Container(
          padding: const EdgeInsets.all(Tokens.sLg),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(Tokens.radiusM),
            border: Border.all(color: Tokens.line),
          ),
          child: Row(
            children: [
              const Icon(AppIcons.assign, size: 18, color: Tokens.petrol),
              const SizedBox(width: Tokens.sMd),
              Expanded(
                child: Text(
                  assigned
                      ? 'المسؤول: ${lead.assignedAgentName}'
                      : 'إسناد لمسؤول',
                  style: AppText.body.copyWith(
                    fontWeight: FontWeight.w700,
                    color: assigned ? Tokens.ink : Tokens.slate,
                  ),
                ),
              ),
              const Icon(AppIcons.chevron, size: 18, color: Tokens.slate),
            ],
          ),
        ),
      ),
    );
  }
}

class _FollowUpCard extends ConsumerWidget {
  const _FollowUpCard({required this.lead});
  final Lead lead;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final has = lead.nextActionNote != null;
    return Material(
      color: Tokens.surface,
      borderRadius: BorderRadius.circular(Tokens.radiusM),
      child: InkWell(
        borderRadius: BorderRadius.circular(Tokens.radiusM),
        onTap: () => _edit(context, ref),
        child: Container(
          padding: const EdgeInsets.all(Tokens.sLg),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(Tokens.radiusM),
            border: Border.all(color: Tokens.line),
          ),
          child: Row(
            children: [
              const Icon(AppIcons.calendar, size: 18, color: Tokens.petrol),
              const SizedBox(width: Tokens.sMd),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      has ? lead.nextActionNote! : 'إضافة متابعة قادمة',
                      style: AppText.body.copyWith(
                        fontWeight: FontWeight.w700,
                        color: has ? Tokens.ink : Tokens.slate,
                      ),
                    ),
                    if (has && lead.nextActionAtMillis != null)
                      Text(
                        _date(lead.nextActionAtMillis!),
                        style: AppText.caption.copyWith(color: Tokens.slate),
                      ),
                  ],
                ),
              ),
              const Icon(AppIcons.edit, size: 16, color: Tokens.slate),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _edit(BuildContext context, WidgetRef ref) async {
    final ctrl = TextEditingController(text: lead.nextActionNote ?? '');
    DateTime? when = lead.nextActionAtMillis == null
        ? null
        : DateTime.fromMillisecondsSinceEpoch(lead.nextActionAtMillis!);
    final result = await showDialog<_FollowUpResult>(
      context: context,
      builder: (dctx) => StatefulBuilder(
        builder: (dctx, setLocal) => AlertDialog(
          backgroundColor: Colors.transparent,
          title: const Text('متابعة قادمة'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: ctrl,
                textDirection: TextDirection.rtl,
                decoration: const InputDecoration(
                  hintText: 'مثال: الاتصال بعد المعاينة',
                ),
              ),
              const SizedBox(height: Tokens.sMd),
              Row(
                children: [
                  const Icon(AppIcons.calendar, size: 18, color: Tokens.slate),
                  const SizedBox(width: Tokens.sSm),
                  Expanded(
                    child: Text(
                      when == null
                          ? 'بدون تاريخ'
                          : _date(when!.millisecondsSinceEpoch),
                      style: AppText.caption,
                    ),
                  ),
                  TextButton(
                    onPressed: () async {
                      final picked = await showDatePicker(
                        context: dctx,
                        initialDate: when ?? DateTime.now(),
                        firstDate: DateTime.now().subtract(
                          const Duration(days: 1),
                        ),
                        lastDate: DateTime.now().add(const Duration(days: 365)),
                      );
                      if (picked != null) setLocal(() => when = picked);
                    },
                    child: const Text('اختيار'),
                  ),
                ],
              ),
            ],
          ),
          actions: [
            if (lead.nextActionNote != null)
              TextButton(
                onPressed: () =>
                    Navigator.pop(dctx, const _FollowUpResult.clear()),
                child: const Text('حذف', style: TextStyle(color: Tokens.flag)),
              ),
            TextButton(
              onPressed: () => Navigator.pop(dctx),
              child: const Text('إلغاء'),
            ),
            FilledButton(
              onPressed: () =>
                  Navigator.pop(dctx, _FollowUpResult(ctrl.text.trim(), when)),
              child: const Text('حفظ'),
            ),
          ],
        ),
      ),
    );
    if (result == null) return;
    HapticFeedback.selectionClick();
    await ref
        .read(leadsProvider.notifier)
        .setFollowUp(
          lead.id,
          note: result.cleared
              ? null
              : (result.note!.isEmpty ? null : result.note),
          at: result.cleared ? null : result.at,
        );
    ref.invalidate(leadDetailProvider(lead.id));
  }

  String _date(int ms) {
    final d = DateTime.fromMillisecondsSinceEpoch(ms);
    return '${d.year}/${d.month.toString().padLeft(2, '0')}/${d.day.toString().padLeft(2, '0')}';
  }
}

class _FollowUpResult {
  const _FollowUpResult(this.note, this.at) : cleared = false;
  const _FollowUpResult.clear() : note = null, at = null, cleared = true;
  final String? note;
  final DateTime? at;
  final bool cleared;
}

class _InfoLine extends StatelessWidget {
  const _InfoLine(this.icon, this.text, this.color);
  final IconData icon;
  final String text;
  final Color color;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 6),
    child: Row(
      children: [
        Icon(icon, size: 16, color: color),
        const SizedBox(width: Tokens.sSm),
        Expanded(
          child: Text(text, style: AppText.caption.copyWith(color: color)),
        ),
      ],
    ),
  );
}

class _ContactBtn extends StatelessWidget {
  const _ContactBtn(this.icon, this.label, this.color, this.onTap);
  final IconData icon;
  final String label;
  final Color color;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Material(
    color: color,
    borderRadius: BorderRadius.circular(Tokens.radiusFull),
    child: InkWell(
      borderRadius: BorderRadius.circular(Tokens.radiusFull),
      onTap: onTap,
      child: Container(
        constraints: const BoxConstraints(minHeight: 48),
        alignment: Alignment.center,
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 18, color: Colors.white),
            const SizedBox(width: 6),
            Text(
              label,
              style: AppText.body.copyWith(
                color: Colors.white,
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
        ),
      ),
    ),
  );
}

class _NoteBubble extends StatelessWidget {
  const _NoteBubble({required this.note});
  final LeadNote note;
  @override
  Widget build(BuildContext context) => Container(
    margin: const EdgeInsets.only(bottom: Tokens.sSm),
    padding: const EdgeInsets.all(Tokens.sMd),
    decoration: BoxDecoration(
      color: Tokens.surface,
      borderRadius: BorderRadius.circular(Tokens.radiusM),
      border: Border.all(color: Tokens.line),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(note.body, style: AppText.body),
        const SizedBox(height: 4),
        Text(
          '${note.authorName ?? ''} · ${_ago(note.createdAtMillis)}',
          style: AppText.micro.copyWith(color: Tokens.slate),
        ),
      ],
    ),
  );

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

class _NoteComposer extends StatelessWidget {
  const _NoteComposer({
    required this.ctrl,
    required this.sending,
    required this.onSend,
  });
  final TextEditingController ctrl;
  final bool sending;
  final VoidCallback onSend;

  @override
  Widget build(BuildContext context) => SafeArea(
    top: false,
    child: Container(
      padding: const EdgeInsets.all(Tokens.sMd),
      decoration: const BoxDecoration(
        color: Tokens.paper,
        border: Border(top: BorderSide(color: Tokens.line)),
      ),
      child: Row(
        children: [
          Expanded(
            child: TextField(
              controller: ctrl,
              textDirection: TextDirection.rtl,
              minLines: 1,
              maxLines: 3,
              decoration: InputDecoration(
                hintText: 'أضف ملاحظة متابعة…',
                filled: true,
                fillColor: Tokens.surface,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(Tokens.radiusM),
                  borderSide: const BorderSide(color: Tokens.line),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(Tokens.radiusM),
                  borderSide: const BorderSide(color: Tokens.line),
                ),
              ),
            ),
          ),
          const SizedBox(width: Tokens.sSm),
          Material(
            color: Tokens.petrol,
            borderRadius: BorderRadius.circular(Tokens.radiusFull),
            child: InkWell(
              borderRadius: BorderRadius.circular(Tokens.radiusFull),
              onTap: sending ? null : onSend,
              child: Container(
                width: 48,
                height: 48,
                alignment: Alignment.center,
                child: sending
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                    : const Icon(AppIcons.check, color: Colors.white, size: 20),
              ),
            ),
          ),
        ],
      ),
    ),
  );
}
