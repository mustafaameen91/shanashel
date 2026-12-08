import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/l10n.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../../auth/controller/auth_controller.dart';
import '../../auth/presentation/auth_screen.dart';
import '../controller/viewings_controller.dart';

/// Opens the viewing-booking sheet. If the buyer isn't signed in, routes to
/// sign-in first (viewings require an account).
Future<void> showBookViewingSheet(
  BuildContext context,
  WidgetRef ref,
  String listingId,
) async {
  final token = ref.read(authControllerProvider.notifier).currentToken;
  if (token == null) {
    final l = context.l10n;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(l.viewingSignInNeeded)));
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
    builder: (_) => _BookSheet(listingId: listingId),
  );
}

class _BookSheet extends ConsumerStatefulWidget {
  const _BookSheet({required this.listingId});
  final String listingId;

  @override
  ConsumerState<_BookSheet> createState() => _BookSheetState();
}

class _BookSheetState extends ConsumerState<_BookSheet> {
  DateTime? _when;
  final _note = TextEditingController();
  bool _sending = false;

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _pick() async {
    final now = DateTime.now();
    final date = await showDatePicker(
      context: context,
      initialDate: _when ?? now.add(const Duration(days: 1)),
      firstDate: now,
      lastDate: now.add(const Duration(days: 120)),
    );
    if (date == null || !mounted) return;
    final time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay(hour: 11, minute: 0),
    );
    if (time == null) return;
    setState(() {
      _when = DateTime(date.year, date.month, date.day, time.hour, time.minute);
    });
  }

  Future<void> _submit() async {
    if (_when == null) {
      await _pick();
      if (_when == null) return;
    }
    setState(() => _sending = true);
    final ok = await ref
        .read(viewingsProvider.notifier)
        .request(widget.listingId, _when!, _note.text.trim());
    if (!mounted) return;
    setState(() => _sending = false);
    final l = context.l10n;
    Navigator.of(context).pop();
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(content: Text(ok ? l.viewingSentMsg : l.viewingLoadError)),
      );
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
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
          Text(l.viewingBookTitle, style: AppText.title),
          const SizedBox(height: Tokens.sLg),
          // Date/time picker field
          Material(
            color: Tokens.surface,
            borderRadius: BorderRadius.circular(Tokens.radiusM),
            child: InkWell(
              borderRadius: BorderRadius.circular(Tokens.radiusM),
              onTap: _pick,
              child: Container(
                padding: const EdgeInsets.all(Tokens.sLg),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(Tokens.radiusM),
                  border: Border.all(color: Tokens.line),
                ),
                child: Row(
                  children: [
                    const Icon(AppIcons.calendar, color: Tokens.petrol),
                    const SizedBox(width: Tokens.sMd),
                    Expanded(
                      child: Text(
                        _when == null ? l.viewingWhen : _fmt(_when!),
                        style: AppText.body.copyWith(
                          fontWeight: FontWeight.w700,
                          color: _when == null ? Tokens.slate : Tokens.ink,
                        ),
                      ),
                    ),
                    const Icon(AppIcons.chevron, size: 18, color: Tokens.slate),
                  ],
                ),
              ),
            ),
          ),
          const SizedBox(height: Tokens.sMd),
          TextField(
            controller: _note,
            minLines: 2,
            maxLines: 4,
            decoration: InputDecoration(
              hintText: l.viewingNoteHint,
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
              backgroundColor: Tokens.petrol,
              minimumSize: const Size.fromHeight(46),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(Tokens.radiusM),
              ),
            ),
            onPressed: _sending ? null : _submit,
            child: _sending
                ? const SizedBox(
                    width: 22,
                    height: 22,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: Colors.white,
                    ),
                  )
                : Text(l.viewingSubmit),
          ),
        ],
      ),
    );
  }

  String _fmt(DateTime d) {
    final hh = d.hour.toString().padLeft(2, '0');
    final mm = d.minute.toString().padLeft(2, '0');
    return '${d.year}/${d.month.toString().padLeft(2, '0')}/${d.day.toString().padLeft(2, '0')} · $hh:$mm';
  }
}
