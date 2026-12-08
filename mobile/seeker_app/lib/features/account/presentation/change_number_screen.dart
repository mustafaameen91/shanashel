import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/l10n/l10n.dart';
import '../../../core/network/api_client.dart';
import '../../auth/controller/auth_controller.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../../../shared/widgets/sub_page_header.dart';

/// Change-number flow (Task 16): request an OTP to the NEW number, then verify.
class ChangeNumberScreen extends ConsumerStatefulWidget {
  const ChangeNumberScreen({super.key});

  static const String path = '/change-number';

  @override
  ConsumerState<ChangeNumberScreen> createState() => _ChangeNumberScreenState();
}

class _ChangeNumberScreenState extends ConsumerState<ChangeNumberScreen> {
  final _phone = TextEditingController();
  final _code = TextEditingController();
  bool _codeSent = false;
  bool _busy = false;
  String _normalizedPhone = '';

  @override
  void dispose() {
    _phone.dispose();
    _code.dispose();
    super.dispose();
  }

  void _snack(String m) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(m)));

  String _mapError(Object e) {
    final l = context.l10n;
    final s = e is ApiException ? e.message : e.toString();
    if (s.contains('409')) return l.numberTaken;
    if (s.contains('400')) return l.sameNumber;
    return l.actionFailed;
  }

  Future<void> _request() async {
    if (_phone.text.trim().length < 6) return;
    setState(() => _busy = true);
    try {
      final dev = await ref
          .read(authControllerProvider.notifier)
          .requestPhoneChange(_phone.text.trim());
      setState(() {
        _codeSent = true;
        _normalizedPhone = _phone.text.trim();
        if (dev != null) _code.text = dev; // dev convenience until SMS exists
      });
    } catch (e) {
      _snack(_mapError(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _verify() async {
    if (_code.text.trim().length < 4) return;
    setState(() => _busy = true);
    try {
      await ref
          .read(authControllerProvider.notifier)
          .verifyPhoneChange(_normalizedPhone, _code.text.trim());
      if (!mounted) return;
      _snack(context.l10n.numberChanged);
      Navigator.of(context).maybePop();
    } catch (e) {
      _snack(_mapError(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: SubPageHeader(title: l.changeNumberTitle),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(Tokens.sLg),
          children: [
            _Field(
              controller: _phone,
              label: l.newNumberLabel,
              hint: '07XXXXXXXXX',
              enabled: !_codeSent,
              keyboardType: TextInputType.phone,
            ),
            if (_codeSent) ...[
              const SizedBox(height: Tokens.sLg),
              Text(
                l.enterCodeSentTo(_normalizedPhone),
                style: AppText.caption.copyWith(color: Tokens.slate),
              ),
              const SizedBox(height: Tokens.sSm),
              _Field(
                controller: _code,
                label: l.sendCode,
                hint: '••••••',
                keyboardType: TextInputType.number,
              ),
            ],
            const SizedBox(height: Tokens.s2xl),
            FilledButton(
              onPressed: _busy ? null : (_codeSent ? _verify : _request),
              style: FilledButton.styleFrom(
                backgroundColor: Tokens.petrol,
                foregroundColor: Colors.white,
                minimumSize: const Size.fromHeight(54),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(Tokens.radiusFull),
                ),
              ),
              child: _busy
                  ? const SizedBox(
                      width: 22,
                      height: 22,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.white,
                      ),
                    )
                  : Text(
                      _codeSent ? l.verifyAndChange : l.sendCode,
                      style: AppText.bodyL.copyWith(
                        color: Colors.white,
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

class _Field extends StatelessWidget {
  const _Field({
    required this.controller,
    required this.label,
    required this.hint,
    this.enabled = true,
    this.keyboardType,
  });
  final TextEditingController controller;
  final String label;
  final String hint;
  final bool enabled;
  final TextInputType? keyboardType;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: AppText.caption.copyWith(fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: Tokens.sSm),
        TextField(
          controller: controller,
          enabled: enabled,
          keyboardType: keyboardType,
          inputFormatters: keyboardType == TextInputType.number
              ? [FilteringTextInputFormatter.digitsOnly]
              : null,
          // Phone/code render LTR even in an RTL layout.
          textDirection: TextDirection.ltr,
          style: AppText.body,
          decoration: InputDecoration(
            hintText: hint,
            prefixIcon: const Icon(AppIcons.call, size: 18),
            filled: true,
            fillColor: Tokens.surface,
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(Tokens.radiusM),
              borderSide: const BorderSide(color: Tokens.line),
            ),
            focusedBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(Tokens.radiusM),
              borderSide: const BorderSide(color: Tokens.petrol, width: 1.5),
            ),
          ),
        ),
      ],
    );
  }
}
