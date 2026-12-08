import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/format/fmt.dart';
import '../../../core/l10n/l10n.dart';
import '../../../shared/widgets/glass.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../controller/auth_controller.dart';
import '../data/auth_repository.dart';

/// Arguments passed to the OTP screen via GoRouter `extra`.
typedef OtpArgs = ({String phone, String? devCode});

/// Enter the OTP sent to the phone, then verify to sign in.
class OtpScreen extends ConsumerStatefulWidget {
  const OtpScreen({super.key, required this.phone, this.devCode});

  final String phone;
  final String? devCode;

  static const String path = '/auth/otp';

  @override
  ConsumerState<OtpScreen> createState() => _OtpScreenState();
}

class _OtpScreenState extends ConsumerState<OtpScreen> {
  final _code = TextEditingController();
  bool _loading = false;

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  Future<void> _verify() async {
    final l = context.l10n;
    final code = _code.text.trim();
    if (code.length < 4) return;
    setState(() => _loading = true);
    try {
      await ref
          .read(authControllerProvider.notifier)
          .verifyOtp(widget.phone, code);
      if (!mounted) return;
      // Back to wherever we started (the shell/Account tab).
      Navigator.of(context).popUntil((r) => r.isFirst);
    } on AuthException catch (e) {
      if (!mounted) return;
      final msg = e.code == 'network_error' ? l.authNetworkError : l.otpInvalid;
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(msg)));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _resend() async {
    final l = context.l10n;
    try {
      final devCode = await ref
          .read(authControllerProvider.notifier)
          .requestOtp(widget.phone);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            content: Text(
              devCode == null ? l.otpResend : l.otpDevHint(devCode),
            ),
          ),
        );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(l.authNetworkError)));
    }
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
            _TopBar(title: l.otpTitle),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(
                  Tokens.sLg,
                  Tokens.s2xl,
                  Tokens.sLg,
                  Tokens.s3xl,
                ),
                children: [
                  Text(
                    l.otpSubtitle(Fmt.iso(widget.phone)),
                    textAlign: TextAlign.center,
                    style: AppText.body.copyWith(color: Tokens.slate),
                  ),
                  const SizedBox(height: Tokens.s2xl),
                  TextField(
                    controller: _code,
                    autofocus: true,
                    keyboardType: TextInputType.number,
                    textAlign: TextAlign.center,
                    textDirection: TextDirection.ltr,
                    maxLength: 6,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                    style: AppText.displayS.copyWith(letterSpacing: 12),
                    onChanged: (v) {
                      if (v.trim().length == 6) _verify();
                    },
                    decoration: InputDecoration(
                      counterText: '',
                      hintText: '••••••',
                      hintStyle: AppText.displayS.copyWith(
                        color: Tokens.line,
                        letterSpacing: 12,
                      ),
                      filled: true,
                      fillColor: Tokens.surface,
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(Tokens.radiusM),
                        borderSide: const BorderSide(color: Tokens.line),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(Tokens.radiusM),
                        borderSide: const BorderSide(
                          color: Tokens.petrol,
                          width: 1.5,
                        ),
                      ),
                    ),
                  ),
                  if (widget.devCode != null) ...[
                    const SizedBox(height: Tokens.sMd),
                    Text(
                      l.otpDevHint(widget.devCode!),
                      textAlign: TextAlign.center,
                      style: AppText.caption.copyWith(color: Tokens.amber),
                    ),
                  ],
                  const SizedBox(height: Tokens.s2xl),
                  FilledButton(
                    onPressed: _loading ? null : _verify,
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
                    child: _loading
                        ? const SizedBox(
                            width: 22,
                            height: 22,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : Text(l.otpVerify),
                  ),
                  const SizedBox(height: Tokens.sMd),
                  TextButton(
                    onPressed: _resend,
                    child: Text(
                      l.otpResend,
                      style: AppText.body.copyWith(color: Tokens.petrol),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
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
          const SizedBox(width: 46),
        ],
      ),
    );
  }
}
