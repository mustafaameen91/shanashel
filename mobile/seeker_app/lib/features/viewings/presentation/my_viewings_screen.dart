import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'package:go_router/go_router.dart';

import '../../../core/format/fmt.dart';
import '../../../core/l10n/l10n.dart';
import '../../../shared/widgets/empty_state.dart';
import '../../../theme/app_shadows.dart';
import '../../auth/controller/auth_controller.dart';
import '../../auth/presentation/auth_screen.dart';
import '../../listing_detail/presentation/listing_detail_screen.dart';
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
    final signedIn = ref.watch(authControllerProvider).asData?.value != null;
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: Text(l.myViewings),
      ),
      body: !signedIn
          ? EmptyState(
              icon: AppIcons.calendar,
              title: l.viewingSignInNeeded,
              actionLabel: l.authLogin,
              onAction: () => context.push(AuthScreen.path),
            )
          : RefreshIndicator(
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
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: v.listingId == null
          ? null
          : () => context.push('${ListingDetailScreen.path}/${v.listingId}'),
      child: Container(
        padding: const EdgeInsets.all(Tokens.sLg),
        decoration: BoxDecoration(
          color: Tokens.surface,
          borderRadius: BorderRadius.circular(Tokens.radiusL),
          boxShadow: AppShadows.card,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    v.listingTitle,
                    style: AppText.label,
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
                    style: AppText.caption.copyWith(
                      color: color,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 2),
            Text(
              '${v.agencyNameAr} · ${v.listingDistrict}',
              style: AppText.caption.copyWith(color: Tokens.slate),
            ),
            const SizedBox(height: Tokens.sSm),
            _line(AppIcons.calendar, _fmt(v.requestedAtMillis), Tokens.ink),
            // The agency's note: a proposed new time (rescheduled), the reason
            // (rejected), or any other message.
            if ((v.agencyNote ?? '').isNotEmpty)
              Container(
                margin: const EdgeInsets.only(top: Tokens.sSm),
                padding: const EdgeInsets.all(Tokens.sSm + 2),
                decoration: BoxDecoration(
                  color: color.withValues(alpha: 0.08),
                  borderRadius: BorderRadius.circular(Tokens.radiusM),
                ),
                child: _line(
                  AppIcons.chat,
                  '${switch (v.status) {
                    'rescheduled' => l.viewingRescheduleNote,
                    'rejected' => l.viewingRejectReason,
                    _ => l.viewingAgencyNoteLabel,
                  }}: ${v.agencyNote}',
                  Tokens.ink,
                ),
              ),
            if ((v.note ?? '').isNotEmpty)
              _line(AppIcons.message, v.note!, Tokens.slate),
            if (v.isCancellable) ...[
              const SizedBox(height: Tokens.sSm),
              Align(
                alignment: AlignmentDirectional.centerEnd,
                child: TextButton.icon(
                  onPressed: () =>
                      ref.read(viewingsProvider.notifier).cancel(v.id),
                  icon: const Icon(
                    AppIcons.error,
                    size: 16,
                    color: Tokens.flag,
                  ),
                  label: Text(
                    l.viewingCancelAction,
                    style: AppText.label.copyWith(color: Tokens.flag),
                  ),
                ),
              ),
            ],
          ],
        ),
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
      'requested' => (l.viewingStatusRequested, Tokens.amber),
      'confirmed' => (l.viewingStatusConfirmed, Tokens.gain),
      'rescheduled' => (l.viewingStatusRescheduled, Tokens.amber),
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
    return Fmt.iso(
      '${d.year}/${d.month.toString().padLeft(2, '0')}/${d.day.toString().padLeft(2, '0')} · $hh:$mm',
    );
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
