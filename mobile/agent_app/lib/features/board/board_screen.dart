import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/auth.dart';
import '../../core/errors.dart';
import '../../core/format.dart';
import '../../shared/widgets/notification_bell.dart';
import '../../shared/widgets/segment_tabs.dart';
import '../../shared/widgets/states.dart';
import '../../shared/widgets/sub_page_header.dart';
import '../../shared/widgets/ui.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_shadows.dart';
import '../../theme/app_sizes.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import '../leads/lead_actions.dart';
import '../leads/pipeline_settings_screen.dart';
import '../transfers/transfers_screen.dart';
import 'board_card.dart';
import 'board_controller.dart';
import 'card_sheet.dart';

/// Sale / Rent boards: horizontal kanban per track. Long-press a card to drag it
/// between columns; tap it for the full action menu.
class BoardScreen extends ConsumerStatefulWidget {
  const BoardScreen({super.key});
  @override
  ConsumerState<BoardScreen> createState() => _BoardScreenState();
}

class _BoardScreenState extends ConsumerState<BoardScreen> {
  String? _track;

  @override
  Widget build(BuildContext context) {
    final user = ref.watch(authProvider).asData?.value;
    final tracks = user?.tracks ?? const ['SALE'];
    final track = tracks.contains(_track) ? _track! : tracks.first;
    final async = ref.watch(boardProvider(track));
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: SubPageHeader(
        title: tracks.length > 1 ? 'خط الصفقات' : (track == 'SALE' ? 'خط المبيعات' : 'خط الإيجار'),
        actions: [
          HeaderAction(
            tooltip: 'طلبات التحويل',
            icon: AppIcons.transfer,
            onPressed: () => context.push(TransfersScreen.path),
          ),
          if (user?.isManager == true)
            HeaderAction(
              tooltip: 'إعدادات المراحل',
              icon: AppIcons.settings,
              onPressed: () => context.push(PipelineSettingsScreen.path, extra: track),
            ),
          const NotificationBell(),
        ],
      ),
      body: Column(
        children: [
          if (tracks.length > 1)
            SegmentTabs(
              items: [for (final t in tracks) (key: t, label: t == 'SALE' ? 'المبيعات' : 'الإيجار', count: null)],
              value: track,
              onChanged: (t) => setState(() => _track = t),
            ),
          Expanded(
            child: async.when(
              skipLoadingOnRefresh: true,
              skipLoadingOnReload: true,
              loading: () => const LoadingView(),
              error: (e, _) => ErrorView(message: errorText(e), onRetry: () => ref.invalidate(boardProvider(track))),
              data: (b) => _Board(key: ValueKey(track), board: b, showAgent: user?.isManager == true),
            ),
          ),
        ],
      ),
    );
  }
}

class _Board extends ConsumerStatefulWidget {
  const _Board({super.key, required this.board, required this.showAgent});
  final BoardData board;
  final bool showAgent;
  @override
  ConsumerState<_Board> createState() => _BoardState();
}

class _BoardState extends ConsumerState<_Board> {
  final _h = ScrollController();
  Timer? _edge;
  double? _pointerX;

  @override
  void dispose() {
    _edge?.cancel();
    _h.dispose();
    super.dispose();
  }

  // While dragging, holding the card near a side edge scrolls the board that way.
  void _dragStart() {
    HapticFeedback.mediumImpact();
    _edge = Timer.periodic(const Duration(milliseconds: 16), (_) {
      final x = _pointerX;
      if (x == null || !_h.hasClients) return;
      final w = context.size?.width ?? 0;
      const e = AppSizes.boardEdgeScroll;
      // RTL: the board's offset grows towards the left edge.
      final dir = x < e ? 1 : (x > w - e ? -1 : 0);
      if (dir == 0) return;
      final to = (_h.offset + dir * 10).clamp(0.0, _h.position.maxScrollExtent);
      _h.jumpTo(to);
    });
  }

  void _dragEnd() {
    _edge?.cancel();
    _edge = null;
    _pointerX = null;
  }

  Future<void> _drop(BoardCard card, BoardColumn col) async {
    if (card.stageId == col.stage.id) return;
    final track = widget.board.track;
    await moveLeadFlow(
      context,
      ref,
      leadId: card.id,
      track: track,
      target: col.stage,
      optimistic: () => ref.read(boardProvider(track).notifier).local(card.id, (c) => c.copyWith(stageId: col.stage.id)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final b = widget.board;
    if (b.columns.isEmpty) {
      return const EmptyView(icon: AppIcons.board, title: 'لا توجد مراحل لهذا المسار');
    }
    return Listener(
      onPointerMove: (e) {
        if (_edge != null) _pointerX = e.localPosition.dx;
      },
      child: RefreshIndicator(
        onRefresh: () => ref.refresh(boardProvider(b.track).future),
        notificationPredicate: (n) => n.depth == 1, // pull inside a column refreshes the board
        child: ListView.separated(
          controller: _h,
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.fromLTRB(Tokens.sLg, Tokens.sSm, Tokens.sLg, Tokens.sLg),
          itemCount: b.columns.length,
          separatorBuilder: (_, _) => const SizedBox(width: Tokens.sMd),
          itemBuilder: (_, i) => _Column(
            col: b.columns[i],
            closedDays: b.closedDays,
            monthly: b.track == 'RENT',
            showAgent: widget.showAgent,
            onDrop: (c) => _drop(c, b.columns[i]),
            onDragStart: _dragStart,
            onDragEnd: _dragEnd,
            onTapCard: (c) => showCardSheet(context, ref, card: c, board: b),
          ),
        ),
      ),
    );
  }
}

class _Column extends StatelessWidget {
  const _Column({
    required this.col,
    required this.closedDays,
    required this.monthly,
    required this.showAgent,
    required this.onDrop,
    required this.onDragStart,
    required this.onDragEnd,
    required this.onTapCard,
  });
  final BoardColumn col;
  final int closedDays;
  final bool monthly;
  final bool showAgent;
  final ValueChanged<BoardCard> onDrop;
  final VoidCallback onDragStart;
  final VoidCallback onDragEnd;
  final ValueChanged<BoardCard> onTapCard;

  @override
  Widget build(BuildContext context) {
    final s = col.stage;
    final closing = s.isWon || s.isLost;
    return DragTarget<BoardCard>(
      onWillAcceptWithDetails: (d) => d.data.stageId != s.id,
      onAcceptWithDetails: (d) => onDrop(d.data),
      builder: (context, candidates, _) {
        final hover = candidates.isNotEmpty;
        return AnimatedContainer(
          duration: const Duration(milliseconds: Tokens.motionSkeleton),
          width: AppSizes.boardColumnWidth,
          decoration: BoxDecoration(
            color: hover ? AppColors.tint(s.color, 0.10) : AppColors.tint(Tokens.slate, 0.06),
            borderRadius: BorderRadius.circular(AppSizes.cardRadius),
            border: Border.all(color: hover ? s.color : Colors.transparent, width: 1.5),
          ),
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(Tokens.sMd, Tokens.sMd, Tokens.sMd, Tokens.sSm),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Dot(s.color, size: AppSizes.dot + 2),
                        const SizedBox(width: Tokens.sSm),
                        Expanded(
                          child: Text(
                            s.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: AppText.body.copyWith(fontWeight: FontWeight.w700),
                          ),
                        ),
                        if (s.isWon) const Icon(AppIcons.won, size: AppSizes.iconSm, color: Tokens.gain),
                        if (s.isLost) const Icon(AppIcons.lost, size: AppSizes.iconSm, color: Tokens.flag),
                        const SizedBox(width: Tokens.sXs),
                        ToneBadge('${col.cards.length}', s.color == Tokens.ink ? Tokens.ink : s.color),
                      ],
                    ),
                    Text(
                      [
                        if (col.total > 0) monthly ? '${Fmt.iqdShort(col.total)} شهرياً' : Fmt.iqdShort(col.total),
                        if (closing) 'آخر $closedDays يوماً',
                      ].join(' · ').ifEmpty('لا صفقات بقيمة'),
                      style: AppText.caption,
                    ),
                  ],
                ),
              ),
              Expanded(
                child: col.cards.isEmpty
                    ? Center(
                        child: Padding(
                          padding: const EdgeInsets.all(Tokens.sXl),
                          child: Text(
                            hover ? 'أفلت هنا' : 'اسحب بطاقة إلى هنا',
                            textAlign: TextAlign.center,
                            style: AppText.caption,
                          ),
                        ),
                      )
                    : ListView.separated(
                        padding: const EdgeInsets.fromLTRB(Tokens.sSm, 0, Tokens.sSm, Tokens.sMd),
                        itemCount: col.cards.length,
                        separatorBuilder: (_, _) => const SizedBox(height: Tokens.sSm),
                        itemBuilder: (_, i) {
                          final c = col.cards[i];
                          return LongPressDraggable<BoardCard>(
                            key: ValueKey(c.id),
                            data: c,
                            onDragStarted: onDragStart,
                            onDragEnd: (_) => onDragEnd(),
                            onDraggableCanceled: (_, _) => onDragEnd(),
                            feedback: Material(
                              color: Colors.transparent,
                              child: Transform.rotate(
                                angle: -0.02,
                                child: Container(
                                  width: AppSizes.boardColumnWidth - Tokens.sLg,
                                  decoration: BoxDecoration(
                                    borderRadius: BorderRadius.circular(Tokens.radiusL),
                                    boxShadow: AppShadows.float,
                                  ),
                                  child: Directionality(
                                    textDirection: TextDirection.rtl,
                                    child: BoardCardView(card: c, showAgent: showAgent, lifted: true),
                                  ),
                                ),
                              ),
                            ),
                            childWhenDragging: Opacity(opacity: 0.35, child: BoardCardView(card: c, showAgent: showAgent)),
                            child: BoardCardView(card: c, showAgent: showAgent, onTap: () => onTapCard(c)),
                          );
                        },
                      ),
              ),
            ],
          ),
        );
      },
    );
  }
}

extension on String {
  String ifEmpty(String other) => isEmpty ? other : this;
}
