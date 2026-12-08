import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/auth.dart';
import '../../core/errors.dart';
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
import 'board_palette.dart';
import 'lead_stage.dart';
import 'pipeline_controller.dart';

/// Managers: stages per track (SALE / RENT). Entry, won and lost stages are locked
/// (rename/recolour only); working stages can be added, reordered and deleted.
class PipelineSettingsScreen extends ConsumerStatefulWidget {
  const PipelineSettingsScreen({super.key, this.initialTrack});
  final String? initialTrack;
  static const path = '/pipeline-settings';

  @override
  ConsumerState<PipelineSettingsScreen> createState() => _PipelineSettingsScreenState();
}

class _PipelineSettingsScreenState extends ConsumerState<PipelineSettingsScreen> {
  late String _track = widget.initialTrack ?? 'SALE';

  PipelineController get _ctrl => ref.read(pipelineProvider(_track).notifier);

  // onReorderItem already adjusts newI for the removed item.
  Future<void> _reorder(List<LeadStage> stages, int oldI, int newI) async {
    final ids = stages.map((s) => s.id).toList();
    final moved = ids.removeAt(oldI);
    ids.insert(newI, moved);
    // Locked stages keep their slots (web rule) — refuse locally with the same message.
    for (var i = 0; i < stages.length; i++) {
      if (stages[i].isLocked && ids[i] != stages[i].id) {
        toast(context, 'مرحلة البداية ومراحل الإغلاق ثابتة في مكانها', error: true);
        return;
      }
    }
    HapticFeedback.selectionClick();
    await guarded(context, () => _ctrl.reorder(ids));
  }

  Future<void> _delete(LeadStage s) async {
    if (!await confirmAction(context, title: 'حذف المرحلة', message: 'حذف «${s.name}»؟ لا يمكن حذف مرحلة فيها طلبات.', danger: true, confirmLabel: 'حذف')) return;
    if (!mounted) return;
    await guarded(context, () => _ctrl.deleteStage(s.id), success: 'حُذفت المرحلة');
  }

  Future<void> _edit(LeadStage? s) async {
    final r = await showAppSheet<({String name, String color})>(context, (_) => _StageEditor(existing: s));
    if (r == null || !mounted) return;
    await guarded(
      context,
      () => s == null ? _ctrl.addStage(r.name, r.color) : _ctrl.updateStage(s.id, name: r.name, colorHex: r.color),
      success: s == null ? 'أُضيفت المرحلة' : 'حُفظت المرحلة',
    );
  }

  @override
  Widget build(BuildContext context) {
    final tracks = ref.watch(authProvider).asData?.value?.tracks ?? const ['SALE'];
    if (!tracks.contains(_track)) _track = tracks.first;
    final async = ref.watch(pipelineProvider(_track));
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: const SubPageHeader(title: 'مراحل خط الصفقات'),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _edit(null),
        icon: const Icon(AppIcons.add),
        label: const Text('مرحلة'),
      ),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (tracks.length > 1)
            SegmentTabs(
              items: [for (final t in tracks) (key: t, label: t == 'SALE' ? 'مسار البيع' : 'مسار الإيجار', count: null)],
              value: _track,
              onChanged: (t) => setState(() => _track = t),
            ),
          Padding(
            padding: const EdgeInsets.fromLTRB(Tokens.sLg, Tokens.sSm, Tokens.sLg, Tokens.sSm),
            child: Text(
              'اسحب المراحل العاملة لإعادة ترتيبها. مراحل البداية والفوز والخسارة ثابتة: يمكن تغيير اسمها ولونها فقط.',
              style: AppText.caption,
            ),
          ),
          Expanded(
            child: async.when(
              skipLoadingOnReload: true,
              skipLoadingOnRefresh: true,
              loading: () => const LoadingView(),
              error: (e, _) => ErrorView(message: errorText(e), onRetry: () => ref.invalidate(pipelineProvider(_track))),
              data: (stages) => ReorderableListView.builder(
                buildDefaultDragHandles: false,
                padding: const EdgeInsets.fromLTRB(Tokens.sLg, 0, Tokens.sLg, Tokens.s4xl * 2),
                itemCount: stages.length,
                onReorderItem: (o, n) => _reorder(stages, o, n),
                itemBuilder: (_, i) {
                  final s = stages[i];
                  return Padding(
                    key: ValueKey(s.id),
                    padding: const EdgeInsets.only(bottom: Tokens.sSm),
                    child: AppCard(
                      radius: Tokens.radiusL,
                      padding: const EdgeInsets.symmetric(horizontal: Tokens.sMd, vertical: Tokens.sXs),
                      onTap: () => _edit(s),
                      child: Row(
                        children: [
                          Dot(s.color, size: AppSizes.dot + 4),
                          const SizedBox(width: Tokens.sMd),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(s.name, style: AppText.body.copyWith(fontWeight: FontWeight.w700)),
                                Text(
                                  [
                                    if (s.isDefault) 'مرحلة البداية',
                                    if (s.isWon) 'مرحلة الفوز',
                                    if (s.isLost) 'مرحلة الخسارة',
                                    '${s.leadsCount} طلب',
                                  ].join(' · '),
                                  style: AppText.caption,
                                ),
                              ],
                            ),
                          ),
                          if (s.isLocked)
                            const Tooltip(
                              message: 'مرحلة ثابتة',
                              child: SizedBox.square(dimension: AppSizes.touch, child: Icon(AppIcons.lock, size: AppSizes.iconMd, color: Tokens.slate)),
                            )
                          else ...[
                            IconButton(
                              tooltip: 'حذف',
                              onPressed: () => _delete(s),
                              icon: const Icon(AppIcons.delete, size: AppSizes.iconMd),
                            ),
                            ReorderableDragStartListener(
                              index: i,
                              child: const SizedBox.square(dimension: AppSizes.touch, child: Icon(AppIcons.dragHandle)),
                            ),
                          ],
                        ],
                      ),
                    ),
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

class _StageEditor extends StatefulWidget {
  const _StageEditor({this.existing});
  final LeadStage? existing;
  @override
  State<_StageEditor> createState() => _StageEditorState();
}

class _StageEditorState extends State<_StageEditor> {
  late final _name = TextEditingController(text: widget.existing?.name ?? '');
  late String _color = stagePalette.contains(widget.existing?.colorHex?.toUpperCase())
      ? widget.existing!.colorHex!.toUpperCase()
      : stagePalette[1];
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SheetBody(
    title: widget.existing == null ? 'مرحلة جديدة' : 'تعديل المرحلة',
    subtitle: widget.existing == null ? 'تُضاف قبل مراحل الإغلاق.' : null,
    children: [
      TextField(
        controller: _name,
        autofocus: widget.existing == null,
        maxLength: 40,
        decoration: InputDecoration(labelText: 'الاسم', errorText: _error),
      ),
      Text('اللون', style: AppText.caption),
      const SizedBox(height: Tokens.sSm),
      Wrap(
        spacing: Tokens.sMd,
        runSpacing: Tokens.sMd,
        children: [
          for (final hex in stagePalette)
            Semantics(
              selected: hex == _color,
              button: true,
              child: InkResponse(
                onTap: () => setState(() => _color = hex),
                radius: AppSizes.touch / 2,
                child: Container(
                  width: AppSizes.swatch,
                  height: AppSizes.swatch,
                  decoration: BoxDecoration(
                    color: hexColor(hex),
                    shape: BoxShape.circle,
                    border: Border.all(color: hex == _color ? Tokens.ink : Colors.transparent, width: 2.5),
                  ),
                  child: hex == _color ? const Icon(AppIcons.check, size: AppSizes.iconMd, color: AppColors.onBrand) : null,
                ),
              ),
            ),
        ],
      ),
      const SizedBox(height: Tokens.sXl),
      GradientButton(
        label: widget.existing == null ? 'إضافة' : 'حفظ',
        onPressed: () {
          final n = _name.text.trim();
          if (n.length < 2) {
            setState(() => _error = 'اسم المرحلة قصير');
            return;
          }
          Navigator.pop(context, (name: n, color: _color));
        },
      ),
    ],
  );
}
