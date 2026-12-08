import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../theme/app_icons.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import 'lead.dart';
import 'lead_detail_screen.dart';
import 'lead_stage.dart';
import 'leads_controller.dart';
import 'pipeline_controller.dart';
import 'pipeline_settings_screen.dart';
import 'stage_picker.dart';

/// The agency's lead pipeline as a phone-friendly paged kanban: swipe between
/// stage columns, each a vertical list of lead cards.
class LeadsScreen extends ConsumerStatefulWidget {
  const LeadsScreen({super.key});

  @override
  ConsumerState<LeadsScreen> createState() => _LeadsScreenState();
}

class _LeadsScreenState extends ConsumerState<LeadsScreen> {
  final _page = PageController();
  int _index = 0;

  @override
  void dispose() {
    _page.dispose();
    super.dispose();
  }

  void _goTo(int i) {
    setState(() => _index = i);
    _page.animateToPage(
      i,
      duration: const Duration(milliseconds: 260),
      curve: Curves.easeOutCubic,
    );
  }

  @override
  Widget build(BuildContext context) {
    final pipeline = ref.watch(pipelineProvider);
    final leads = ref.watch(leadsProvider);

    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: const Text('خط العملاء'),
        actions: [
          IconButton(
            icon: const Icon(AppIcons.settings, color: Tokens.slate),
            tooltip: 'تعديل المراحل',
            onPressed: () => context.push(PipelineSettingsScreen.path),
          ),
        ],
      ),
      body: pipeline.when(
        loading: () => const Center(
          child: CircularProgressIndicator(color: Tokens.petrol),
        ),
        error: (_, _) => _PipelineError(
          onRetry: () => ref.read(pipelineProvider.notifier).refresh(),
        ),
        data: (stages) {
          if (stages.isEmpty) {
            return const Center(child: Text('لا توجد مراحل'));
          }
          if (_index >= stages.length) _index = stages.length - 1;
          final allLeads = leads.asData?.value ?? const <Lead>[];
          return Column(
            children: [
              _StagePills(
                stages: stages,
                leads: allLeads,
                activeIndex: _index,
                onTap: _goTo,
              ),
              Expanded(
                child: RefreshIndicator(
                  color: Tokens.petrol,
                  onRefresh: () async {
                    await ref.read(leadsProvider.notifier).refresh();
                    await ref.read(pipelineProvider.notifier).refresh();
                  },
                  child: PageView.builder(
                    controller: _page,
                    reverse: true, // RTL: first stage on the right
                    itemCount: stages.length,
                    onPageChanged: (i) => setState(() => _index = i),
                    itemBuilder: (_, i) {
                      final stage = stages[i];
                      final stageLeads = allLeads
                          .where((l) => l.stageId == stage.id)
                          .toList();
                      return _StageColumn(
                        stage: stage,
                        leads: stageLeads,
                        stages: stages,
                        loading: leads.isLoading,
                      );
                    },
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

/// Horizontal, swipeable stage selector synced with the board.
class _StagePills extends StatelessWidget {
  const _StagePills({
    required this.stages,
    required this.leads,
    required this.activeIndex,
    required this.onTap,
  });

  final List<LeadStage> stages;
  final List<Lead> leads;
  final int activeIndex;
  final ValueChanged<int> onTap;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 54,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: Tokens.sLg),
        itemCount: stages.length,
        separatorBuilder: (_, _) => const SizedBox(width: Tokens.sSm),
        itemBuilder: (context, i) {
          final s = stages[i];
          final count = leads.where((l) => l.stageId == s.id).length;
          final active = i == activeIndex;
          return Center(
            child: Material(
              color: active ? s.color : Tokens.surface,
              borderRadius: BorderRadius.circular(Tokens.radiusFull),
              child: InkWell(
                borderRadius: BorderRadius.circular(Tokens.radiusFull),
                onTap: () => onTap(i),
                child: Container(
                  constraints: const BoxConstraints(minHeight: 36),
                  padding: const EdgeInsets.symmetric(
                    horizontal: Tokens.sMd,
                    vertical: Tokens.sSm,
                  ),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(Tokens.radiusFull),
                    border: Border.all(color: active ? s.color : Tokens.line),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        width: 8,
                        height: 8,
                        decoration: BoxDecoration(
                          color: active ? Colors.white : s.color,
                          shape: BoxShape.circle,
                        ),
                      ),
                      const SizedBox(width: 6),
                      Text(
                        s.name,
                        style: AppText.caption.copyWith(
                          color: active ? Colors.white : Tokens.ink,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(width: 6),
                      Text(
                        '$count',
                        style: AppText.micro.copyWith(
                          color: active ? Colors.white : Tokens.slate,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

/// One stage's column: a vertical list of its lead cards (or an empty state).
class _StageColumn extends StatelessWidget {
  const _StageColumn({
    required this.stage,
    required this.leads,
    required this.stages,
    required this.loading,
  });

  final LeadStage stage;
  final List<Lead> leads;
  final List<LeadStage> stages;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    if (leads.isEmpty) {
      return ListView(
        children: [
          const SizedBox(height: 120),
          Icon(
            stage.isWon
                ? AppIcons.won
                : stage.isLost
                ? AppIcons.lost
                : AppIcons.chat,
            size: 52,
            color: stage.color.withValues(alpha: 0.5),
          ),
          const SizedBox(height: Tokens.sLg),
          Center(
            child: Text(
              'لا يوجد عملاء في «${stage.name}»',
              style: AppText.title,
            ),
          ),
          const SizedBox(height: Tokens.sSm),
          Center(
            child: Text(
              loading ? 'جارٍ التحميل…' : 'اسحب يميناً ويساراً لتصفّح المراحل',
              style: AppText.caption.copyWith(color: Tokens.slate),
            ),
          ),
        ],
      );
    }
    return ListView.separated(
      padding: const EdgeInsets.all(Tokens.sLg),
      itemCount: leads.length,
      separatorBuilder: (_, _) => const SizedBox(height: Tokens.sMd),
      itemBuilder: (_, i) =>
          _LeadCard(key: ValueKey(leads[i].id), lead: leads[i], stages: stages),
    );
  }
}

class _LeadCard extends ConsumerWidget {
  const _LeadCard({super.key, required this.lead, required this.stages});
  final Lead lead;
  final List<LeadStage> stages;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final channelIcon = switch (lead.channel) {
      'call' => AppIcons.call,
      'whatsapp' => AppIcons.whatsapp,
      _ => AppIcons.message,
    };
    final stageColor = lead.stage?.color ?? Tokens.slate;
    return Material(
      color: Tokens.surface,
      borderRadius: BorderRadius.circular(Tokens.radiusM),
      child: InkWell(
        borderRadius: BorderRadius.circular(Tokens.radiusM),
        onTap: () =>
            context.push(LeadDetailScreen.pathFor(lead.id), extra: lead),
        child: Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(Tokens.radiusM),
            border: Border.all(color: Tokens.line),
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(Tokens.radiusM),
            child: IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // Stage color as a leading spine (RTL → right edge).
                  Container(width: 4, color: stageColor),
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.all(Tokens.sLg),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Icon(channelIcon, size: 18, color: Tokens.petrol),
                              const SizedBox(width: Tokens.sSm),
                              Expanded(
                                child: Text(
                                  lead.listingTitle,
                                  style: AppText.body.copyWith(
                                    fontWeight: FontWeight.w700,
                                  ),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                              if (lead.isNew) const _NewDot(),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(
                            '${lead.listingDistrict} · ${lead.listingRef} · ${_ago(lead.createdAtMillis)}',
                            style: AppText.caption.copyWith(
                              color: Tokens.slate,
                            ),
                          ),
                          if (lead.responseTimeSeconds != null) ...[
                            const SizedBox(height: 4),
                            _MetaRow(
                              AppIcons.check,
                              'تم الرد خلال ${_dur(lead.responseTimeSeconds!)}',
                              Tokens.gain,
                            ),
                          ] else ...[
                            const SizedBox(height: 4),
                            _MetaRow(
                              AppIcons.time,
                              'بانتظار الرد · ${_ago(lead.createdAtMillis)}',
                              Tokens.flag,
                            ),
                          ],
                          if (lead.assignedAgentName != null)
                            _MetaRow(
                              AppIcons.user,
                              lead.assignedAgentName!,
                              Tokens.slate,
                            ),
                          if (lead.nextActionNote != null)
                            _MetaRow(
                              AppIcons.calendar,
                              lead.nextActionNote!,
                              Tokens.petrol,
                            ),
                          const SizedBox(height: Tokens.sMd),
                          Row(
                            children: [
                              Expanded(
                                child: _MoveButton(
                                  stageName: lead.stage?.name ?? 'بدون مرحلة',
                                  color: stageColor,
                                  onTap: () => showStagePicker(
                                    context,
                                    ref,
                                    lead,
                                    stages,
                                  ),
                                ),
                              ),
                              const SizedBox(width: Tokens.sSm),
                              _IconChip(
                                icon: AppIcons.note,
                                badge: lead.notesCount,
                                onTap: () => context.push(
                                  LeadDetailScreen.pathFor(lead.id),
                                  extra: lead,
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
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

class _MetaRow extends StatelessWidget {
  const _MetaRow(this.icon, this.text, this.color);
  final IconData icon;
  final String text;
  final Color color;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 4),
    child: Row(
      children: [
        Icon(icon, size: 14, color: color),
        const SizedBox(width: 6),
        Expanded(
          child: Text(
            text,
            style: AppText.caption.copyWith(color: color),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ),
      ],
    ),
  );
}

class _MoveButton extends StatelessWidget {
  const _MoveButton({
    required this.stageName,
    required this.color,
    required this.onTap,
  });
  final String stageName;
  final Color color;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: color.withValues(alpha: 0.12),
      borderRadius: BorderRadius.circular(Tokens.radiusFull),
      child: InkWell(
        borderRadius: BorderRadius.circular(Tokens.radiusFull),
        onTap: onTap,
        child: Container(
          constraints: const BoxConstraints(minHeight: 44),
          padding: const EdgeInsets.symmetric(horizontal: Tokens.sMd),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(AppIcons.board, size: 16, color: color),
              const SizedBox(width: 6),
              Flexible(
                child: Text(
                  'نقل · $stageName',
                  style: AppText.caption.copyWith(
                    color: color,
                    fontWeight: FontWeight.w700,
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _IconChip extends StatelessWidget {
  const _IconChip({required this.icon, required this.onTap, this.badge = 0});
  final IconData icon;
  final int badge;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Tokens.paper,
      borderRadius: BorderRadius.circular(Tokens.radiusFull),
      child: InkWell(
        borderRadius: BorderRadius.circular(Tokens.radiusFull),
        onTap: onTap,
        child: Container(
          width: 44,
          height: 44,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(Tokens.radiusFull),
            border: Border.all(color: Tokens.line),
          ),
          child: badge > 0
              ? Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(icon, size: 18, color: Tokens.slate),
                    Text(
                      '$badge',
                      style: AppText.micro.copyWith(color: Tokens.petrol),
                    ),
                  ],
                )
              : Icon(icon, size: 18, color: Tokens.slate),
        ),
      ),
    );
  }
}

class _NewDot extends StatelessWidget {
  const _NewDot();
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: Tokens.sSm, vertical: 2),
    decoration: BoxDecoration(
      color: Tokens.flag,
      borderRadius: BorderRadius.circular(Tokens.radiusFull),
    ),
    child: Text(
      'جديد',
      style: AppText.micro.copyWith(
        color: Colors.white,
        fontWeight: FontWeight.w700,
      ),
    ),
  );
}

class _PipelineError extends StatelessWidget {
  const _PipelineError({required this.onRetry});
  final VoidCallback onRetry;
  @override
  Widget build(BuildContext context) => Center(
    child: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        const Icon(AppIcons.error, size: 52, color: Tokens.slate),
        const SizedBox(height: Tokens.sLg),
        Text('تعذّر تحميل خط العملاء', style: AppText.title),
        const SizedBox(height: Tokens.sLg),
        FilledButton(onPressed: onRetry, child: const Text('إعادة المحاولة')),
      ],
    ),
  );
}

/// Light haptic used across pipeline interactions.
void pipelineHaptic() => HapticFeedback.selectionClick();
