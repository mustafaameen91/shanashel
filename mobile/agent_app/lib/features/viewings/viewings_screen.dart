import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../theme/app_icons.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import 'viewing.dart';
import 'viewings_controller.dart';

class ViewingsScreen extends ConsumerStatefulWidget {
  const ViewingsScreen({super.key});

  @override
  ConsumerState<ViewingsScreen> createState() => _ViewingsScreenState();
}

class _ViewingsScreenState extends ConsumerState<ViewingsScreen> {
  String _filter = 'all'; // all | pending | active | done

  bool _matches(Viewing v) => switch (_filter) {
    'pending' => v.isPending,
    'active' => v.isActive && !v.isPending,
    'done' => v.isTerminal,
    _ => true,
  };

  @override
  Widget build(BuildContext context) {
    final async = ref.watch(viewingsProvider);
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: const Text('المعاينات'),
      ),
      body: Column(
        children: [
          _FilterBar(
            value: _filter,
            onChanged: (f) => setState(() => _filter = f),
          ),
          Expanded(
            child: RefreshIndicator(
              color: Tokens.petrol,
              onRefresh: () => ref.read(viewingsProvider.notifier).refresh(),
              child: async.when(
                loading: () => const Center(
                  child: CircularProgressIndicator(color: Tokens.petrol),
                ),
                error: (_, _) => _Error(
                  onRetry: () => ref.read(viewingsProvider.notifier).refresh(),
                ),
                data: (all) {
                  final list = all.where(_matches).toList();
                  if (list.isEmpty) return const _Empty();
                  return ListView.separated(
                    padding: const EdgeInsets.all(Tokens.sLg),
                    itemCount: list.length,
                    separatorBuilder: (_, _) =>
                        const SizedBox(height: Tokens.sMd),
                    itemBuilder: (_, i) =>
                        _ViewingCard(key: ValueKey(list[i].id), v: list[i]),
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

class _FilterBar extends StatelessWidget {
  const _FilterBar({required this.value, required this.onChanged});
  final String value;
  final ValueChanged<String> onChanged;

  static const _opts = [
    ('all', 'الكل'),
    ('pending', 'جديدة'),
    ('active', 'قادمة'),
    ('done', 'منتهية'),
  ];

  @override
  Widget build(BuildContext context) => SizedBox(
    height: 50,
    child: ListView.separated(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.symmetric(horizontal: Tokens.sLg),
      itemCount: _opts.length,
      separatorBuilder: (_, _) => const SizedBox(width: Tokens.sSm),
      itemBuilder: (context, i) {
        final (id, label) = _opts[i];
        final active = id == value;
        return Center(
          child: Material(
            color: active ? Tokens.petrol : Tokens.surface,
            borderRadius: BorderRadius.circular(Tokens.radiusFull),
            child: InkWell(
              borderRadius: BorderRadius.circular(Tokens.radiusFull),
              onTap: () => onChanged(id),
              child: Container(
                constraints: const BoxConstraints(minHeight: 36),
                padding: const EdgeInsets.symmetric(horizontal: Tokens.sLg),
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(Tokens.radiusFull),
                  border: Border.all(
                    color: active ? Tokens.petrol : Tokens.line,
                  ),
                ),
                child: Text(
                  label,
                  style: AppText.caption.copyWith(
                    color: active ? Colors.white : Tokens.ink,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ),
          ),
        );
      },
    ),
  );
}

class _ViewingCard extends ConsumerWidget {
  const _ViewingCard({super.key, required this.v});
  final Viewing v;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final meta = viewingStatusMeta(v.status);
    final toneColor = switch (meta.tone) {
      'ok' => Tokens.gain,
      'warn' => Tokens.brass,
      'flag' => Tokens.flag,
      'info' => Tokens.petrol,
      _ => Tokens.slate,
    };
    final ctrl = ref.read(viewingsProvider.notifier);
    return Container(
      padding: const EdgeInsets.all(Tokens.sLg),
      decoration: BoxDecoration(
        color: Tokens.surface,
        borderRadius: BorderRadius.circular(Tokens.radiusM),
        border: Border.all(
          color: v.isPending ? Tokens.brass : Tokens.line,
          width: v.isPending ? 1.5 : 1,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  v.listingTitle,
                  style: AppText.body.copyWith(fontWeight: FontWeight.w700),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              _StatusChip(label: meta.label, color: toneColor),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            '${v.listingDistrict} · ${v.listingRef}',
            style: AppText.caption.copyWith(color: Tokens.slate),
          ),
          const SizedBox(height: Tokens.sSm),
          _Line(AppIcons.calendar, _dateTime(v.requestedAtMillis), Tokens.ink),
          if (v.note != null) _Line(AppIcons.chat, v.note!, Tokens.slate),
          if (v.agencyNote != null)
            _Line(AppIcons.note, v.agencyNote!, Tokens.petrol),
          if (v.outcome != null) _Line(AppIcons.check, v.outcome!, Tokens.gain),
          if (v.seekerPhone != null) ...[
            const SizedBox(height: Tokens.sMd),
            Row(
              children: [
                Expanded(
                  child: _MiniBtn(
                    AppIcons.call,
                    'اتصال',
                    Tokens.petrol,
                    () => _launch('tel:${v.seekerPhone}'),
                  ),
                ),
                const SizedBox(width: Tokens.sSm),
                Expanded(
                  child: _MiniBtn(
                    AppIcons.whatsapp,
                    'واتساب',
                    Tokens.gain,
                    () => _launch(
                      'https://wa.me/${v.seekerPhone!.replaceAll(RegExp(r'[^0-9]'), '')}',
                    ),
                  ),
                ),
              ],
            ),
          ],
          if (!v.isTerminal) ...[
            const Divider(height: Tokens.sLg * 1.4, color: Tokens.line),
            _actions(context, ctrl),
          ],
        ],
      ),
    );
  }

  Widget _actions(BuildContext context, ViewingsController ctrl) {
    final buttons = <Widget>[];
    if (v.isPending) {
      buttons.add(
        _act('تأكيد', AppIcons.check, Tokens.gain, () => ctrl.confirm(v.id)),
      );
    } else {
      buttons.add(
        _act(
          'تم الحضور',
          AppIcons.check,
          Tokens.gain,
          () => _completeDialog(context, ctrl),
        ),
      );
      buttons.add(
        _act('لم يحضر', AppIcons.error, Tokens.flag, () => ctrl.noShow(v.id)),
      );
    }
    buttons.add(
      _act(
        'إعادة جدولة',
        AppIcons.calendar,
        Tokens.petrol,
        () => _rescheduleFlow(context, ctrl),
      ),
    );
    if (v.isPending) {
      buttons.add(
        _act(
          'رفض',
          AppIcons.delete,
          Tokens.flag,
          () => _rejectDialog(context, ctrl),
        ),
      );
    }
    return Wrap(spacing: Tokens.sSm, runSpacing: Tokens.sSm, children: buttons);
  }

  Widget _act(String label, IconData icon, Color color, VoidCallback onTap) =>
      OutlinedButton.icon(
        onPressed: () {
          HapticFeedback.selectionClick();
          onTap();
        },
        icon: Icon(icon, size: 16, color: color),
        label: Text(label, style: TextStyle(color: color)),
        style: OutlinedButton.styleFrom(
          side: BorderSide(color: color.withValues(alpha: 0.4)),
          minimumSize: const Size(0, 40),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(Tokens.radiusFull),
          ),
        ),
      );

  Future<void> _rescheduleFlow(
    BuildContext context,
    ViewingsController ctrl,
  ) async {
    final when = await _pickDateTime(context, v.requestedAtMillis);
    if (when == null) return;
    await ctrl.reschedule(v.id, when, null);
  }

  Future<void> _rejectDialog(
    BuildContext context,
    ViewingsController ctrl,
  ) async {
    final note = await _noteDialog(context, 'سبب الرفض (اختياري)');
    if (note == null) return; // cancelled
    await ctrl.reject(v.id, note.isEmpty ? null : note);
  }

  Future<void> _completeDialog(
    BuildContext context,
    ViewingsController ctrl,
  ) async {
    final note = await _noteDialog(context, 'نتيجة المعاينة (اختياري)');
    if (note == null) return;
    await ctrl.complete(v.id, note.isEmpty ? null : note);
  }

  Future<void> _launch(String uri) =>
      launchUrl(Uri.parse(uri), mode: LaunchMode.externalApplication);

  String _dateTime(int ms) {
    final d = DateTime.fromMillisecondsSinceEpoch(ms);
    final hh = d.hour.toString().padLeft(2, '0');
    final mm = d.minute.toString().padLeft(2, '0');
    return '${d.year}/${d.month.toString().padLeft(2, '0')}/${d.day.toString().padLeft(2, '0')} · $hh:$mm';
  }
}

Future<DateTime?> _pickDateTime(BuildContext context, int initialMs) async {
  final init = DateTime.fromMillisecondsSinceEpoch(initialMs);
  final date = await showDatePicker(
    context: context,
    initialDate: init.isBefore(DateTime.now()) ? DateTime.now() : init,
    firstDate: DateTime.now(),
    lastDate: DateTime.now().add(const Duration(days: 180)),
  );
  if (date == null || !context.mounted) return null;
  final time = await showTimePicker(
    context: context,
    initialTime: TimeOfDay.fromDateTime(init),
  );
  if (time == null) return null;
  return DateTime(date.year, date.month, date.day, time.hour, time.minute);
}

Future<String?> _noteDialog(BuildContext context, String hint) {
  final ctrl = TextEditingController();
  return showDialog<String>(
    context: context,
    builder: (dctx) => AlertDialog(
      backgroundColor: Colors.transparent,
      content: TextField(
        controller: ctrl,
        textDirection: TextDirection.rtl,
        minLines: 1,
        maxLines: 3,
        decoration: InputDecoration(hintText: hint),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(dctx),
          child: const Text('إلغاء'),
        ),
        FilledButton(
          onPressed: () => Navigator.pop(dctx, ctrl.text.trim()),
          child: const Text('حفظ'),
        ),
      ],
    ),
  );
}

class _StatusChip extends StatelessWidget {
  const _StatusChip({required this.label, required this.color});
  final String label;
  final Color color;
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: Tokens.sSm, vertical: 2),
    decoration: BoxDecoration(
      color: color.withValues(alpha: 0.12),
      borderRadius: BorderRadius.circular(Tokens.radiusFull),
    ),
    child: Text(
      label,
      style: AppText.micro.copyWith(color: color, fontWeight: FontWeight.w700),
    ),
  );
}

class _Line extends StatelessWidget {
  const _Line(this.icon, this.text, this.color);
  final IconData icon;
  final String text;
  final Color color;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 4),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 15, color: color),
        const SizedBox(width: 6),
        Expanded(
          child: Text(text, style: AppText.caption.copyWith(color: color)),
        ),
      ],
    ),
  );
}

class _MiniBtn extends StatelessWidget {
  const _MiniBtn(this.icon, this.label, this.color, this.onTap);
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
        constraints: const BoxConstraints(minHeight: 42),
        alignment: Alignment.center,
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 16, color: Colors.white),
            const SizedBox(width: 6),
            Text(
              label,
              style: AppText.caption.copyWith(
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

class _Empty extends StatelessWidget {
  const _Empty();
  @override
  Widget build(BuildContext context) => ListView(
    children: [
      const SizedBox(height: 140),
      const Icon(AppIcons.calendar, size: 54, color: Tokens.slate),
      const SizedBox(height: Tokens.sLg),
      Center(child: Text('لا توجد معاينات', style: AppText.title)),
      const SizedBox(height: Tokens.sSm),
      Center(
        child: Text(
          'عندما يطلب مشترٍ معاينة لأحد عقاراتكم ستظهر هنا',
          style: AppText.caption.copyWith(color: Tokens.slate),
          textAlign: TextAlign.center,
        ),
      ),
    ],
  );
}

class _Error extends StatelessWidget {
  const _Error({required this.onRetry});
  final VoidCallback onRetry;
  @override
  Widget build(BuildContext context) => ListView(
    children: [
      const SizedBox(height: 140),
      const Icon(AppIcons.error, size: 54, color: Tokens.slate),
      const SizedBox(height: Tokens.sLg),
      Center(child: Text('تعذّر تحميل المعاينات', style: AppText.title)),
      const SizedBox(height: Tokens.sLg),
      Center(
        child: FilledButton(
          onPressed: onRetry,
          child: const Text('إعادة المحاولة'),
        ),
      ),
    ],
  );
}
