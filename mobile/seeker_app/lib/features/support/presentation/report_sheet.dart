import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/l10n.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../../auth/controller/auth_controller.dart';
import '../../auth/presentation/auth_screen.dart';
import '../controller/tickets_controller.dart';

/// Opens the "report a listing" sheet (requires sign-in).
Future<void> showReportSheet(
  BuildContext context,
  WidgetRef ref,
  String listingId,
) async {
  final token = ref.read(authControllerProvider.notifier).currentToken;
  if (token == null) {
    context.push(AuthScreen.path);
    return;
  }
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Tokens.paper,
    showDragHandle: true,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(
        top: Radius.circular(Tokens.radiusXl),
      ),
    ),
    builder: (_) => _ReportSheet(listingId: listingId),
  );
}

class _ReportSheet extends ConsumerStatefulWidget {
  const _ReportSheet({required this.listingId});
  final String listingId;
  @override
  ConsumerState<_ReportSheet> createState() => _ReportSheetState();
}

class _ReportSheetState extends ConsumerState<_ReportSheet> {
  String? _reason;
  final _note = TextEditingController();
  bool _sending = false;

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _submit(String reasonLabel) async {
    setState(() => _sending = true);
    final ok = await ref
        .read(ticketsProvider.notifier)
        .create(
          kind: 'report_listing',
          subject: reasonLabel,
          body: _note.text.trim().isEmpty ? reasonLabel : _note.text.trim(),
          targetType: 'listing',
          targetId: widget.listingId,
        );
    if (!mounted) return;
    setState(() => _sending = false);
    final l = context.l10n;
    Navigator.of(context).pop();
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(ok ? l.reportSent : l.retry)));
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final reasons = <String, String>{
      l.reasonDuplicate: l.reasonDuplicate,
      l.reasonUnavailable: l.reasonUnavailable,
      l.reasonMisleading: l.reasonMisleading,
      l.reasonMedia: l.reasonMedia,
      l.reasonOther: l.reasonOther,
    };
    return Padding(
      padding: EdgeInsets.only(
        left: Tokens.sLg,
        right: Tokens.sLg,
        top: Tokens.sSm,
        bottom: MediaQuery.of(context).viewInsets.bottom + Tokens.sLg,
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(l.reportTitle, style: AppText.title),
          const SizedBox(height: Tokens.sLg),
          Text(
            l.reportReason,
            style: AppText.caption.copyWith(color: Tokens.slate),
          ),
          const SizedBox(height: Tokens.sSm),
          Wrap(
            spacing: Tokens.sSm,
            runSpacing: Tokens.sSm,
            children: reasons.keys.map((r) {
              final sel = _reason == r;
              return ChoiceChip(
                label: Text(r),
                selected: sel,
                onSelected: (_) => setState(() => _reason = r),
                selectedColor: Tokens.petrol.withValues(alpha: 0.14),
                labelStyle: TextStyle(
                  color: sel ? Tokens.petrol : Tokens.ink,
                  fontWeight: sel ? FontWeight.w700 : FontWeight.w500,
                ),
                shape: StadiumBorder(
                  side: BorderSide(color: sel ? Tokens.petrol : Tokens.line),
                ),
                backgroundColor: Tokens.surface,
              );
            }).toList(),
          ),
          const SizedBox(height: Tokens.sMd),
          TextField(
            controller: _note,
            minLines: 2,
            maxLines: 4,
            decoration: InputDecoration(
              hintText: l.reportNoteHint,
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
          const SizedBox(height: Tokens.sLg),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: Tokens.flag,
              minimumSize: const Size.fromHeight(46),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(Tokens.radiusM),
              ),
            ),
            onPressed: (_reason == null || _sending)
                ? null
                : () => _submit(_reason!),
            child: _sending
                ? const SizedBox(
                    width: 22,
                    height: 22,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: Colors.white,
                    ),
                  )
                : Text(l.reportSend),
          ),
        ],
      ),
    );
  }
}
