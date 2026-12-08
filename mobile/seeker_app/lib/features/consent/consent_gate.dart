import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/l10n/l10n.dart';
import '../legal/legal_screen.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import 'consent.dart';

/// Invisible gate: when the signed-in user has an outstanding terms/privacy
/// version to accept, it shows a one-time bottom sheet. Renders nothing itself.
class ConsentGate extends ConsumerStatefulWidget {
  const ConsentGate({super.key});

  @override
  ConsumerState<ConsentGate> createState() => _ConsentGateState();
}

class _ConsentGateState extends ConsumerState<ConsentGate> {
  bool _shown = false;

  @override
  Widget build(BuildContext context) {
    final status = ref.watch(consentProvider).asData?.value;
    if (status != null && status.any && !_shown) {
      _shown = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _show(status);
      });
    }
    // Reset so a later version bump can prompt again within the session.
    if (status != null && !status.any) _shown = false;
    return const SizedBox.shrink();
  }

  Future<void> _show(ConsentStatus status) async {
    final l = context.l10n;
    await showModalBottomSheet<void>(
      context: context,
      useRootNavigator: true,
      isDismissible: false,
      enableDrag: false,
      backgroundColor: Tokens.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(Tokens.radiusXl),
        ),
      ),
      builder: (sheetContext) => SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.all(Tokens.sLg),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(l.consentTitle, style: AppText.title),
              const SizedBox(height: Tokens.sSm),
              Text(
                l.consentBody,
                style: AppText.body.copyWith(color: Tokens.slate, height: 1.6),
              ),
              const SizedBox(height: Tokens.sLg),
              if (status.termsNeeds)
                _LinkRow(
                  label: l.consentReadTerms,
                  onTap: () => context.push(
                    '${LegalScreen.path}/terms',
                    extra: l.termsOfUse,
                  ),
                ),
              if (status.privacyNeeds)
                _LinkRow(
                  label: l.consentReadPrivacy,
                  onTap: () => context.push(
                    '${LegalScreen.path}/privacy',
                    extra: l.privacyPolicy,
                  ),
                ),
              const SizedBox(height: Tokens.sLg),
              FilledButton(
                onPressed: () async {
                  await acceptConsent(ref, status.pending);
                  if (sheetContext.mounted) Navigator.of(sheetContext).pop();
                },
                style: FilledButton.styleFrom(
                  backgroundColor: Tokens.petrol,
                  foregroundColor: Colors.white,
                  minimumSize: const Size.fromHeight(46),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(Tokens.radiusM),
                  ),
                ),
                child: Text(
                  l.consentAgree,
                  style: AppText.bodyL.copyWith(fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _LinkRow extends StatelessWidget {
  const _LinkRow({required this.label, required this.onTap});
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: Tokens.sSm),
        child: Row(
          children: [
            const Icon(Icons.chevron_left, size: 20, color: Tokens.petrol),
            const SizedBox(width: Tokens.sXs),
            Text(
              label,
              style: AppText.body.copyWith(
                color: Tokens.petrol,
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
