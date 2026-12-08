import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/l10n.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../controller/tickets_controller.dart';
import '../domain/ticket.dart';

class SupportScreen extends ConsumerWidget {
  const SupportScreen({super.key});
  static const String path = '/support';

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final async = ref.watch(ticketsProvider);
    return Scaffold(
      backgroundColor: Tokens.paper,
      appBar: AppBar(
        backgroundColor: Tokens.paper,
        title: Text(l.supportTitle),
      ),
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: Tokens.petrol,
        onPressed: () => _compose(context, ref),
        icon: const Icon(AppIcons.add, color: Colors.white),
        label: Text(l.newRequest, style: const TextStyle(color: Colors.white)),
      ),
      body: RefreshIndicator(
        color: Tokens.petrol,
        onRefresh: () => ref.read(ticketsProvider.notifier).refresh(),
        child: async.when(
          loading: () => const Center(
            child: CircularProgressIndicator(color: Tokens.petrol),
          ),
          error: (_, _) => Center(
            child: FilledButton(
              onPressed: () => ref.read(ticketsProvider.notifier).refresh(),
              child: Text(l.retry),
            ),
          ),
          data: (list) => list.isEmpty
              ? _empty(l)
              : ListView.separated(
                  padding: const EdgeInsets.all(Tokens.sLg),
                  itemCount: list.length,
                  separatorBuilder: (_, _) =>
                      const SizedBox(height: Tokens.sMd),
                  itemBuilder: (_, i) => _Card(t: list[i]),
                ),
        ),
      ),
    );
  }

  Widget _empty(AppLocalizations l) => ListView(
    children: [
      const SizedBox(height: 160),
      const Icon(AppIcons.help, size: 56, color: Tokens.slate),
      const SizedBox(height: Tokens.sLg),
      Center(child: Text(l.supportEmptyTitle, style: AppText.title)),
      const SizedBox(height: Tokens.sSm),
      Center(
        child: Text(
          l.supportEmptyHint,
          style: AppText.caption.copyWith(color: Tokens.slate),
          textAlign: TextAlign.center,
        ),
      ),
    ],
  );

  Future<void> _compose(BuildContext context, WidgetRef ref) async {
    final l = context.l10n;
    final subject = TextEditingController();
    final body = TextEditingController();
    final sending = ValueNotifier(false);
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Tokens.paper,
      showDragHandle: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(Tokens.radiusL),
        ),
      ),
      builder: (sheetCtx) => Padding(
        padding: EdgeInsets.only(
          left: Tokens.sLg,
          right: Tokens.sLg,
          top: Tokens.sSm,
          bottom: MediaQuery.of(sheetCtx).viewInsets.bottom + Tokens.sLg,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(l.newRequest, style: AppText.title),
            const SizedBox(height: Tokens.sLg),
            TextField(
              controller: subject,
              decoration: InputDecoration(
                labelText: l.ticketSubject,
                filled: true,
                fillColor: Tokens.surface,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(Tokens.radiusM),
                ),
              ),
            ),
            const SizedBox(height: Tokens.sMd),
            TextField(
              controller: body,
              minLines: 3,
              maxLines: 6,
              decoration: InputDecoration(
                labelText: l.ticketBody,
                filled: true,
                fillColor: Tokens.surface,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(Tokens.radiusM),
                ),
              ),
            ),
            const SizedBox(height: Tokens.sLg),
            ValueListenableBuilder(
              valueListenable: sending,
              builder: (_, busy, _) => FilledButton(
                style: FilledButton.styleFrom(
                  backgroundColor: Tokens.petrol,
                  minimumSize: const Size.fromHeight(50),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(Tokens.radiusFull),
                  ),
                ),
                onPressed: busy
                    ? null
                    : () async {
                        if (subject.text.trim().isEmpty ||
                            body.text.trim().isEmpty) {
                          return;
                        }
                        sending.value = true;
                        final ok = await ref
                            .read(ticketsProvider.notifier)
                            .create(
                              kind: 'support',
                              subject: subject.text.trim(),
                              body: body.text.trim(),
                            );
                        if (!sheetCtx.mounted) return;
                        Navigator.of(sheetCtx).pop();
                        ScaffoldMessenger.of(context)
                          ..hideCurrentSnackBar()
                          ..showSnackBar(
                            SnackBar(
                              content: Text(ok ? l.reportSent : l.retry),
                            ),
                          );
                      },
                child: busy
                    ? const SizedBox(
                        width: 22,
                        height: 22,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                    : Text(l.ticketSend),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Card extends StatelessWidget {
  const _Card({required this.t});
  final SeekerTicket t;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final (label, color) = switch (t.status) {
      'open' => (l.ticketStatusOpen, Tokens.amber),
      'in_progress' => (l.ticketStatusInProgress, Tokens.petrol),
      'resolved' => (l.ticketStatusResolved, Tokens.gain),
      _ => (l.ticketStatusClosed, Tokens.slate),
    };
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
                  t.subject,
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
          Text(t.body, style: AppText.caption.copyWith(color: Tokens.slate)),
          if (t.adminNote != null) ...[
            const SizedBox(height: Tokens.sSm),
            Container(
              padding: const EdgeInsets.all(Tokens.sMd),
              decoration: BoxDecoration(
                color: Tokens.petrol.withValues(alpha: 0.06),
                borderRadius: BorderRadius.circular(Tokens.radiusS),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Icon(AppIcons.chat, size: 15, color: Tokens.petrol),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      '${l.teamReply}: ${t.adminNote}',
                      style: AppText.caption.copyWith(color: Tokens.petrol),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}
