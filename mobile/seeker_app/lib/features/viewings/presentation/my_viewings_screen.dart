import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/l10n.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../controller/viewings_controller.dart';
import '../domain/viewing.dart';

class MyViewingsScreen extends ConsumerWidget {
  const MyViewingsScreen({super.key});
  static const String path = '/my-viewings';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final async = ref.watch(viewingsProvider);
    return Scaffold(
      backgroundColor: Tokens.paper,
      appBar: AppBar(backgroundColor: Tokens.paper, title: Text(l.myViewings)),
      body: RefreshIndicator(
        color: Tokens.petrol,
        onRefresh: () => ref.read(viewingsProvider.notifier).refresh(),
        child: async.when(
          loading: () => const Center(
            child: CircularProgressIndicator(color: Tokens.petrol),
          ),
          error: (_, _) => _Error(
            l.viewingLoadError,
            () => ref.read(viewingsProvider.notifier).refresh(),
          ),
          data: (list) => list.isEmpty
              ? _Empty(l.viewingEmptyTitle, l.viewingEmptyHint)
              : ListView.separated(
                  padding: const EdgeInsets.all(Tokens.sLg),
                  itemCount: list.length,
                  separatorBuilder: (_, _) =>
                      const SizedBox(height: Tokens.sMd),
                  itemBuilder: (_, i) => _Card(v: list[i]),
                ),
        ),
      ),
    );
  }
}

class _Card extends ConsumerWidget {
  const _Card({required this.v});
  final SeekerViewing v;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final (label, color) = _statusMeta(context, v.status);
    return Container(
      padding: const EdgeInsets.all(Tokens.sLg),
      decoration: BoxDecoration(
        color: Tokens.surface,
        borderRadius: BorderRadius.circular(Tokens.radiusM),
        border: Border.all(color: Tokens.line),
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
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: Tokens.sSm,
                  vertical: 2,
                ),
                decoration: BoxDecoration(
                  color: color.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(Tokens.radiusFull),
                ),
                child: Text(
                  label,
                  style: AppText.micro.copyWith(
                    color: color,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            '${v.agencyNameAr} · ${v.listingDistrict}',
            style: AppText.caption.copyWith(color: Tokens.slate),
          ),
          const SizedBox(height: Tokens.sSm),
          _line(AppIcons.calendar, _fmt(v.requestedAtMillis), Tokens.ink),
          if (v.agencyNote != null)
            _line(
              AppIcons.chat,
              '${l.viewingAgencyNoteLabel}: ${v.agencyNote}',
              Tokens.petrol,
            ),
          if (v.isCancellable) ...[
            const SizedBox(height: Tokens.sSm),
            Align(
              alignment: AlignmentDirectional.centerEnd,
              child: TextButton.icon(
                onPressed: () =>
                    ref.read(viewingsProvider.notifier).cancel(v.id),
                icon: const Icon(AppIcons.error, size: 16, color: Tokens.flag),
                label: Text(
                  l.viewingCancelAction,
                  style: const TextStyle(color: Tokens.flag),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _line(IconData icon, String text, Color color) => Padding(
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

  (String, Color) _statusMeta(BuildContext context, String s) {
    final l = context.l10n;
    return switch (s) {
      'requested' => (l.viewingStatusRequested, Tokens.brass),
      'confirmed' => (l.viewingStatusConfirmed, Tokens.gain),
      'rescheduled' => (l.viewingStatusRescheduled, Tokens.petrol),
      'completed' => (l.viewingStatusCompleted, Tokens.gain),
      'no_show' => (l.viewingStatusNoShow, Tokens.flag),
      'cancelled' => (l.viewingStatusCancelled, Tokens.slate),
      'rejected' => (l.viewingStatusRejected, Tokens.flag),
      _ => (s, Tokens.slate),
    };
  }

  String _fmt(int ms) {
    final d = DateTime.fromMillisecondsSinceEpoch(ms);
    final hh = d.hour.toString().padLeft(2, '0');
    final mm = d.minute.toString().padLeft(2, '0');
    return '${d.year}/${d.month.toString().padLeft(2, '0')}/${d.day.toString().padLeft(2, '0')} · $hh:$mm';
  }
}

class _Empty extends StatelessWidget {
  const _Empty(this.title, this.hint);
  final String title;
  final String hint;
  @override
  Widget build(BuildContext context) => ListView(
    children: [
      const SizedBox(height: 160),
      const Icon(AppIcons.calendar, size: 56, color: Tokens.slate),
      const SizedBox(height: Tokens.sLg),
      Center(child: Text(title, style: AppText.title)),
      const SizedBox(height: Tokens.sSm),
      Center(
        child: Text(
          hint,
          style: AppText.caption.copyWith(color: Tokens.slate),
          textAlign: TextAlign.center,
        ),
      ),
    ],
  );
}

class _Error extends StatelessWidget {
  const _Error(this.msg, this.onRetry);
  final String msg;
  final VoidCallback onRetry;
  @override
  Widget build(BuildContext context) => ListView(
    children: [
      const SizedBox(height: 160),
      const Icon(AppIcons.error, size: 56, color: Tokens.slate),
      const SizedBox(height: Tokens.sLg),
      Center(child: Text(msg, style: AppText.title)),
      const SizedBox(height: Tokens.sLg),
      Center(
        child: FilledButton(
          onPressed: onRetry,
          child: Text(context.l10n.retry),
        ),
      ),
    ],
  );
}
