import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/l10n.dart';
import '../../../shared/widgets/glass.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../brokers/controller/brokers_controller.dart';
import '../../developers/controller/developers_controller.dart';
import '../controller/alerts_controller.dart';
import '../domain/saved_alert.dart';

/// Create an alert: pick a type (broker/developer/project), the specific one,
/// and how often to be notified.
class NewAlertScreen extends ConsumerStatefulWidget {
  const NewAlertScreen({super.key});

  static const String path = '/alerts/new';

  @override
  ConsumerState<NewAlertScreen> createState() => _NewAlertScreenState();
}

class _NewAlertScreenState extends ConsumerState<NewAlertScreen> {
  AlertTargetType _type = AlertTargetType.broker;
  AlertFrequency _frequency = AlertFrequency.weekly;
  String? _selectedId;

  /// Live targets from the API (brokers / developers / their projects).
  AsyncValue<List<_Target>> get _targetsAsync => switch (_type) {
    AlertTargetType.broker =>
      ref
          .watch(brokersProvider)
          .whenData(
            (list) => [
              for (final b in list)
                _Target(b.id, b.name, b.agencyAr, b.imageUrl),
            ],
          ),
    AlertTargetType.developer =>
      ref
          .watch(developersProvider)
          .whenData(
            (list) => [
              for (final d in list)
                _Target(d.id, d.name, d.taglineAr, d.logoUrl),
            ],
          ),
    AlertTargetType.project =>
      ref
          .watch(developersProvider)
          .whenData(
            (list) => [
              for (final d in list)
                for (final p in d.projectList)
                  _Target(p.id, p.nameAr, p.districtAr, p.imageUrl),
            ],
          ),
  };

  List<_Target> get _targets => _targetsAsync.asData?.value ?? const [];

  void _setType(AlertTargetType type) {
    setState(() {
      _type = type;
      _selectedId = null; // selection doesn't carry across types
    });
  }

  void _save() {
    final target = _targets.firstWhere((t) => t.id == _selectedId);
    ref
        .read(alertsProvider.notifier)
        .add(
          type: _type,
          targetId: target.id,
          targetName: target.name,
          targetImage: target.image,
          frequency: _frequency,
        );
    Navigator.of(context).pop();
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(context.l10n.alertCreated)));
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            _TopBar(title: l.alertNewTitle),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(
                  Tokens.sLg,
                  Tokens.sSm,
                  Tokens.sLg,
                  Tokens.s3xl,
                ),
                children: [
                  _SectionLabel(l.alertTypeSectionLabel),
                  const SizedBox(height: Tokens.sMd),
                  _TypeSegment(selected: _type, onChanged: _setType),
                  const SizedBox(height: Tokens.s2xl),
                  _SectionLabel(l.alertChooseTarget),
                  const SizedBox(height: Tokens.sMd),
                  ..._targetsAsync.when(
                    loading: () => const [
                      Padding(
                        padding: EdgeInsets.all(Tokens.s2xl),
                        child: Center(child: CircularProgressIndicator()),
                      ),
                    ],
                    error: (_, _) => [
                      EmptyState(
                        icon: AppIcons.error,
                        title: l.loadErrorTitle,
                        actionLabel: l.retry,
                        onAction: () => _type == AlertTargetType.broker
                            ? ref.invalidate(brokersProvider)
                            : ref.invalidate(developersProvider),
                      ),
                    ],
                    data: (targets) => [
                      for (final t in targets) ...[
                        _TargetRow(
                          target: t,
                          selected: _selectedId == t.id,
                          onTap: () => setState(() => _selectedId = t.id),
                        ),
                        const SizedBox(height: Tokens.sSm),
                      ],
                    ],
                  ),
                  const SizedBox(height: Tokens.sLg),
                  _SectionLabel(l.alertFrequencySectionLabel),
                  const SizedBox(height: Tokens.sMd),
                  for (final f in AlertFrequency.values) ...[
                    _OptionRow(
                      label: f.label(l),
                      selected: _frequency == f,
                      onTap: () => setState(() => _frequency = f),
                    ),
                    const SizedBox(height: Tokens.sSm),
                  ],
                ],
              ),
            ),
            SafeArea(
              top: false,
              child: Padding(
                padding: const EdgeInsets.fromLTRB(
                  Tokens.sLg,
                  0,
                  Tokens.sLg,
                  Tokens.sMd,
                ),
                child: FilledButton(
                  onPressed: _selectedId == null ? null : _save,
                  style: FilledButton.styleFrom(
                    backgroundColor: Tokens.petrol,
                    foregroundColor: Colors.white,
                    disabledBackgroundColor: Tokens.line,
                    minimumSize: const Size.fromHeight(52),
                    textStyle: AppText.bodyL.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(Tokens.radiusFull),
                    ),
                  ),
                  child: Text(l.alertSave),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Target {
  const _Target(this.id, this.name, this.subtitle, this.image);
  final String id;
  final String name;
  final String subtitle;
  final String image;
}

/// A three-way segmented control for the target type.
class _TypeSegment extends StatelessWidget {
  const _TypeSegment({required this.selected, required this.onChanged});
  final AlertTargetType selected;
  final ValueChanged<AlertTargetType> onChanged;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: Tokens.paper,
        borderRadius: BorderRadius.circular(Tokens.radiusFull),
        border: Border.all(color: Tokens.line),
      ),
      child: Row(
        children: [
          for (final t in AlertTargetType.values)
            Expanded(
              child: _segment(
                label: t.label(l),
                icon: t.icon,
                active: t == selected,
                onTap: () => onChanged(t),
              ),
            ),
        ],
      ),
    );
  }

  Widget _segment({
    required String label,
    required IconData icon,
    required bool active,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 160),
        padding: const EdgeInsets.symmetric(vertical: Tokens.sMd),
        decoration: BoxDecoration(
          color: active ? Tokens.petrol : Colors.transparent,
          borderRadius: BorderRadius.circular(Tokens.radiusFull),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 17, color: active ? Colors.white : Tokens.slate),
            const SizedBox(width: Tokens.sXs),
            Flexible(
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: AppText.caption.copyWith(
                  color: active ? Colors.white : Tokens.slate,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _TargetRow extends StatelessWidget {
  const _TargetRow({
    required this.target,
    required this.selected,
    required this.onTap,
  });
  final _Target target;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(Tokens.sMd),
        decoration: BoxDecoration(
          color: selected
              ? Tokens.petrol.withValues(alpha: 0.08)
              : Tokens.surface,
          borderRadius: BorderRadius.circular(Tokens.radiusM),
          border: Border.all(
            color: selected ? Tokens.petrol : Tokens.line,
            width: selected ? 1.5 : 1,
          ),
        ),
        child: Row(
          children: [
            CircleAvatar(
              radius: 20,
              backgroundColor: Tokens.line,
              backgroundImage: target.image.isEmpty
                  ? null
                  : NetworkImage(target.image),
              child: target.image.isEmpty
                  ? const Icon(AppIcons.project, size: 18, color: Tokens.slate)
                  : null,
            ),
            const SizedBox(width: Tokens.sMd),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    target.name,
                    style: AppText.body.copyWith(fontWeight: FontWeight.w700),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 2),
                  Text(
                    target.subtitle,
                    style: AppText.caption,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
              ),
            ),
            const SizedBox(width: Tokens.sSm),
            _radio(selected),
          ],
        ),
      ),
    );
  }
}

class _OptionRow extends StatelessWidget {
  const _OptionRow({
    required this.label,
    required this.selected,
    required this.onTap,
  });
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(Tokens.sLg),
        decoration: BoxDecoration(
          color: selected
              ? Tokens.petrol.withValues(alpha: 0.08)
              : Tokens.surface,
          borderRadius: BorderRadius.circular(Tokens.radiusM),
          border: Border.all(
            color: selected ? Tokens.petrol : Tokens.line,
            width: selected ? 1.5 : 1,
          ),
        ),
        child: Row(
          children: [
            Expanded(
              child: Text(
                label,
                style: AppText.bodyL.copyWith(
                  fontWeight: FontWeight.w600,
                  color: selected ? Tokens.petrol : Tokens.ink,
                ),
              ),
            ),
            _radio(selected),
          ],
        ),
      ),
    );
  }
}

Widget _radio(bool selected) {
  return Container(
    width: 22,
    height: 22,
    decoration: BoxDecoration(
      shape: BoxShape.circle,
      color: selected ? Tokens.petrol : Colors.transparent,
      border: Border.all(
        color: selected ? Tokens.petrol : Tokens.slate,
        width: 2,
      ),
    ),
    child: selected
        ? const Icon(AppIcons.check, size: 14, color: Colors.white)
        : null,
  );
}

class _SectionLabel extends StatelessWidget {
  const _SectionLabel(this.text);
  final String text;

  @override
  Widget build(BuildContext context) {
    return Text(text, style: AppText.title);
  }
}

class _TopBar extends StatelessWidget {
  const _TopBar({required this.title});
  final String title;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        Tokens.sLg,
        Tokens.sSm,
        Tokens.sLg,
        Tokens.sSm,
      ),
      child: Row(
        children: [
          GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () => Navigator.of(context).maybePop(),
            child: const GlassSurface(
              circle: true,
              padding: EdgeInsets.all(Tokens.sMd),
              child: Icon(AppIcons.back, size: 22, color: Tokens.ink),
            ),
          ),
          Expanded(
            child: Text(
              title,
              textAlign: TextAlign.center,
              style: AppText.title,
            ),
          ),
          const SizedBox(width: 46), // balances the back button
        ],
      ),
    );
  }
}
