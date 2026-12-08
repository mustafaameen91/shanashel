import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../theme/app_icons.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import 'lead_stage.dart';
import 'pipeline_controller.dart';

/// A tasteful fixed palette agencies pick stage colors from (semantic status
/// colors — kept off brass, which is verification-only).
const _palette = <String>[
  '#2563EB',
  '#7C3AED',
  '#D97706',
  '#0D9488',
  '#16A34A',
  '#DC2626',
  '#DB2777',
  '#475569',
];

class PipelineSettingsScreen extends ConsumerWidget {
  const PipelineSettingsScreen({super.key});
  static const path = '/pipeline-settings';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final pipeline = ref.watch(pipelineProvider);
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: const Text('مراحل خط العملاء'),
      ),
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: Tokens.petrol,
        onPressed: () => _editStage(context, ref, null),
        icon: const Icon(AppIcons.add, color: Colors.white),
        label: const Text('مرحلة', style: TextStyle(color: Colors.white)),
      ),
      body: pipeline.when(
        loading: () => const Center(
          child: CircularProgressIndicator(color: Tokens.petrol),
        ),
        error: (_, _) => Center(
          child: FilledButton(
            onPressed: () => ref.read(pipelineProvider.notifier).refresh(),
            child: const Text('إعادة المحاولة'),
          ),
        ),
        data: (stages) => Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(
                Tokens.sLg,
                Tokens.sLg,
                Tokens.sLg,
                Tokens.sSm,
              ),
              child: Row(
                children: [
                  const Icon(
                    AppIcons.dragHandle,
                    size: 18,
                    color: Tokens.slate,
                  ),
                  const SizedBox(width: Tokens.sSm),
                  Expanded(
                    child: Text(
                      'اسحب لإعادة الترتيب. اضغط للتعديل.',
                      style: AppText.caption.copyWith(color: Tokens.slate),
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: ReorderableListView.builder(
                padding: const EdgeInsets.fromLTRB(
                  Tokens.sLg,
                  0,
                  Tokens.sLg,
                  96,
                ),
                itemCount: stages.length,
                // ignore: deprecated_member_use
                onReorder: (oldI, newI) async {
                  HapticFeedback.selectionClick();
                  final ids = stages.map((s) => s.id).toList();
                  if (newI > oldI) newI -= 1;
                  final moved = ids.removeAt(oldI);
                  ids.insert(newI, moved);
                  await ref.read(pipelineProvider.notifier).reorder(ids);
                },
                itemBuilder: (context, i) => _StageRow(
                  key: ValueKey(stages[i].id),
                  stage: stages[i],
                  index: i,
                  canDelete: stages.length > 1,
                  onEdit: () => _editStage(context, ref, stages[i]),
                  onDelete: () => _deleteStage(context, ref, stages[i]),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _deleteStage(
    BuildContext context,
    WidgetRef ref,
    LeadStage stage,
  ) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (dctx) => AlertDialog(
        backgroundColor: Colors.transparent,
        title: const Text('حذف المرحلة'),
        content: Text(
          'سيتم نقل أي عملاء في «${stage.name}» إلى مرحلة الدخول. متابعة؟',
          style: AppText.body,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dctx, false),
            child: const Text('إلغاء'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: Tokens.flag),
            onPressed: () => Navigator.pop(dctx, true),
            child: const Text('حذف'),
          ),
        ],
      ),
    );
    if (ok != true) return;
    final err = await ref.read(pipelineProvider.notifier).deleteStage(stage.id);
    if (err != null && context.mounted) {
      final msg = err == 'cannot_delete_last_stage'
          ? 'لا يمكن حذف المرحلة الوحيدة'
          : 'تعذّر الحذف';
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
    }
  }

  Future<void> _editStage(
    BuildContext context,
    WidgetRef ref,
    LeadStage? existing,
  ) async {
    final result = await showModalBottomSheet<_StageDraft>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      showDragHandle: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(Tokens.radiusL),
        ),
      ),
      builder: (_) => _StageEditor(existing: existing),
    );
    if (result == null) return;
    final ctrl = ref.read(pipelineProvider.notifier);
    if (existing == null) {
      await ctrl.addStage(result.name, result.colorHex);
    } else {
      await ctrl.updateStage(
        existing.id,
        name: result.name,
        colorHex: result.colorHex,
        isDefault: result.isDefault ? true : null,
        isWon: result.isWon,
        isLost: result.isLost,
      );
    }
  }
}

class _StageRow extends StatelessWidget {
  const _StageRow({
    super.key,
    required this.stage,
    required this.index,
    required this.canDelete,
    required this.onEdit,
    required this.onDelete,
  });
  final LeadStage stage;
  final int index;
  final bool canDelete;
  final VoidCallback onEdit;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Tokens.sSm),
      child: Material(
        color: Tokens.surface,
        borderRadius: BorderRadius.circular(Tokens.radiusM),
        child: InkWell(
          borderRadius: BorderRadius.circular(Tokens.radiusM),
          onTap: onEdit,
          child: Container(
            padding: const EdgeInsets.symmetric(
              horizontal: Tokens.sMd,
              vertical: Tokens.sMd,
            ),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(Tokens.radiusM),
              border: Border.all(color: Tokens.line),
            ),
            child: Row(
              children: [
                Container(
                  width: 14,
                  height: 14,
                  decoration: BoxDecoration(
                    color: stage.color,
                    shape: BoxShape.circle,
                  ),
                ),
                const SizedBox(width: Tokens.sMd),
                Expanded(
                  child: Row(
                    children: [
                      Flexible(
                        child: Text(
                          stage.name,
                          style: AppText.body.copyWith(
                            fontWeight: FontWeight.w700,
                          ),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      if (stage.isDefault) const _Tag('الدخول', Tokens.petrol),
                      if (stage.isWon) const _Tag('نجاح', Tokens.gain),
                      if (stage.isLost) const _Tag('خسارة', Tokens.flag),
                    ],
                  ),
                ),
                if (canDelete)
                  IconButton(
                    icon: const Icon(
                      AppIcons.delete,
                      size: 20,
                      color: Tokens.slate,
                    ),
                    onPressed: onDelete,
                    tooltip: 'حذف',
                  ),
                ReorderableDragStartListener(
                  index: index,
                  child: const Padding(
                    padding: EdgeInsets.symmetric(horizontal: Tokens.sSm),
                    child: Icon(AppIcons.dragHandle, color: Tokens.slate),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _Tag extends StatelessWidget {
  const _Tag(this.label, this.color);
  final String label;
  final Color color;
  @override
  Widget build(BuildContext context) => Container(
    margin: const EdgeInsets.only(right: Tokens.sSm),
    padding: const EdgeInsets.symmetric(horizontal: Tokens.sSm, vertical: 1),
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

class _StageDraft {
  _StageDraft({
    required this.name,
    required this.colorHex,
    required this.isDefault,
    required this.isWon,
    required this.isLost,
  });
  final String name;
  final String? colorHex;
  final bool isDefault;
  final bool isWon;
  final bool isLost;
}

class _StageEditor extends StatefulWidget {
  const _StageEditor({this.existing});
  final LeadStage? existing;
  @override
  State<_StageEditor> createState() => _StageEditorState();
}

class _StageEditorState extends State<_StageEditor> {
  late final TextEditingController _name = TextEditingController(
    text: widget.existing?.name ?? '',
  );
  late String _color = widget.existing?.colorHex ?? _palette.first;
  late bool _isWon = widget.existing?.isWon ?? false;
  late bool _isLost = widget.existing?.isLost ?? false;
  late bool _isDefault = widget.existing?.isDefault ?? false;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final editing = widget.existing != null;
    return Padding(
      padding: EdgeInsets.only(
        left: Tokens.sLg,
        right: Tokens.sLg,
        bottom: MediaQuery.of(context).viewInsets.bottom + Tokens.sLg,
        top: Tokens.sSm,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(editing ? 'تعديل المرحلة' : 'مرحلة جديدة', style: AppText.title),
          const SizedBox(height: Tokens.sLg),
          TextField(
            controller: _name,
            textDirection: TextDirection.rtl,
            autofocus: !editing,
            decoration: InputDecoration(
              labelText: 'الاسم',
              filled: true,
              fillColor: Tokens.surface,
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(Tokens.radiusM),
              ),
            ),
          ),
          const SizedBox(height: Tokens.sLg),
          Text('اللون', style: AppText.caption.copyWith(color: Tokens.slate)),
          const SizedBox(height: Tokens.sSm),
          Wrap(
            spacing: Tokens.sMd,
            runSpacing: Tokens.sMd,
            children: _palette.map((hex) {
              final selected = hex == _color;
              return GestureDetector(
                onTap: () => setState(() => _color = hex),
                child: Container(
                  width: 40,
                  height: 40,
                  decoration: BoxDecoration(
                    color: _hex(hex),
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: selected ? Tokens.ink : Colors.transparent,
                      width: 3,
                    ),
                  ),
                  child: selected
                      ? const Icon(
                          AppIcons.check,
                          color: Colors.white,
                          size: 20,
                        )
                      : null,
                ),
              );
            }).toList(),
          ),
          const SizedBox(height: Tokens.sLg),
          _toggle(
            'مرحلة الدخول (العملاء الجدد)',
            _isDefault,
            (v) => setState(() => _isDefault = v),
          ),
          _toggle('مرحلة نجاح (صفقة مغلقة)', _isWon, (v) {
            setState(() {
              _isWon = v;
              if (v) _isLost = false;
            });
          }),
          _toggle('مرحلة خسارة (غير مهتم)', _isLost, (v) {
            setState(() {
              _isLost = v;
              if (v) _isWon = false;
            });
          }),
          const SizedBox(height: Tokens.sLg),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: Tokens.petrol,
              minimumSize: const Size.fromHeight(50),
            ),
            onPressed: () {
              final name = _name.text.trim();
              if (name.isEmpty) return;
              Navigator.pop(
                context,
                _StageDraft(
                  name: name,
                  colorHex: _color,
                  isDefault: _isDefault,
                  isWon: _isWon,
                  isLost: _isLost,
                ),
              );
            },
            child: Text(editing ? 'حفظ' : 'إضافة'),
          ),
        ],
      ),
    );
  }

  Widget _toggle(String label, bool value, ValueChanged<bool> onChanged) =>
      SwitchListTile(
        contentPadding: EdgeInsets.zero,
        activeThumbColor: Tokens.petrol,
        title: Text(label, style: AppText.body),
        value: value,
        onChanged: onChanged,
      );

  Color _hex(String hex) =>
      Color(int.parse('FF${hex.substring(1)}', radix: 16));
}
