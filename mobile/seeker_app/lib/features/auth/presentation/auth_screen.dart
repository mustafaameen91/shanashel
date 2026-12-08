import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/l10n/l10n.dart';
import '../../../shared/widgets/brand_mark.dart';
import '../../../shared/widgets/glass.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/app_text.dart';
import '../../../theme/tokens.g.dart';
import '../controller/auth_controller.dart';
import 'otp_screen.dart';

/// Login / registration — phone-first (the norm in Iraq). Requests an OTP, then
/// hands off to [OtpScreen] to verify and sign in.
class AuthScreen extends ConsumerStatefulWidget {
  const AuthScreen({super.key});

  static const String path = '/auth';

  @override
  ConsumerState<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends ConsumerState<AuthScreen> {
  bool _register = false;
  bool _loading = false;
  final _name = TextEditingController();
  final _phone = TextEditingController();

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final l = context.l10n;
    var digits = _phone.text.trim();
    // Iraqi mobiles are written locally as 07XX…; drop the leading 0 for +964.
    if (digits.startsWith('0')) digits = digits.substring(1);
    if (digits.length < 9) {
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(l.authInvalidPhone)));
      return;
    }
    final phone = '+964$digits';
    setState(() => _loading = true);
    try {
      final devCode = await ref
          .read(authControllerProvider.notifier)
          .requestOtp(phone);
      if (!mounted) return;
      context.push(OtpScreen.path, extra: (phone: phone, devCode: devCode));
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(l.authNetworkError)));
    } finally {
      if (mounted) setState(() => _loading = false);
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
            _TopBar(title: _register ? l.authRegister : l.authLogin),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(
                  Tokens.sLg,
                  Tokens.sLg,
                  Tokens.sLg,
                  Tokens.s3xl,
                ),
                children: [
                  const Center(child: BrandMark(size: 76)),
                  const SizedBox(height: Tokens.sLg),
                  Text(
                    l.authWelcome,
                    textAlign: TextAlign.center,
                    style: AppText.displayS,
                  ),
                  const SizedBox(height: Tokens.sXs),
                  Text(
                    l.signInSubtitle,
                    textAlign: TextAlign.center,
                    style: AppText.caption.copyWith(color: Tokens.slate),
                  ),
                  const SizedBox(height: Tokens.s2xl),
                  _ModeToggle(
                    register: _register,
                    loginLabel: l.authLogin,
                    registerLabel: l.authRegister,
                    onChanged: (r) => setState(() => _register = r),
                  ),
                  const SizedBox(height: Tokens.s2xl),
                  if (_register) ...[
                    _FieldLabel(l.authNameLabel),
                    const SizedBox(height: Tokens.sSm),
                    _NameField(controller: _name, hint: l.authNameHint),
                    const SizedBox(height: Tokens.sLg),
                  ],
                  _FieldLabel(l.authPhoneLabel),
                  const SizedBox(height: Tokens.sSm),
                  _PhoneField(controller: _phone),
                  const SizedBox(height: Tokens.s2xl),
                  FilledButton(
                    onPressed: _loading ? null : _submit,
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
                        : Text(l.authContinue),
                  ),
                  const SizedBox(height: Tokens.sLg),
                  Text(
                    l.authTerms,
                    textAlign: TextAlign.center,
                    style: AppText.micro.copyWith(color: Tokens.slate),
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

class _ModeToggle extends StatelessWidget {
  const _ModeToggle({
    required this.register,
    required this.loginLabel,
    required this.registerLabel,
    required this.onChanged,
  });
  final bool register;
  final String loginLabel;
  final String registerLabel;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: Tokens.paper,
        borderRadius: BorderRadius.circular(Tokens.radiusFull),
        border: Border.all(color: Tokens.line),
      ),
      child: Row(
        children: [
          _seg(loginLabel, !register, () => onChanged(false)),
          _seg(registerLabel, register, () => onChanged(true)),
        ],
      ),
    );
  }

  Widget _seg(String label, bool active, VoidCallback onTap) {
    return Expanded(
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 160),
          padding: const EdgeInsets.symmetric(vertical: Tokens.sMd),
          decoration: BoxDecoration(
            color: active ? Tokens.petrol : Colors.transparent,
            borderRadius: BorderRadius.circular(Tokens.radiusFull),
          ),
          child: Text(
            label,
            textAlign: TextAlign.center,
            style: AppText.body.copyWith(
              color: active ? Colors.white : Tokens.slate,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
      ),
    );
  }
}

class _FieldLabel extends StatelessWidget {
  const _FieldLabel(this.text);
  final String text;
  @override
  Widget build(BuildContext context) =>
      Text(text, style: AppText.caption.copyWith(fontWeight: FontWeight.w700));
}

class _NameField extends StatelessWidget {
  const _NameField({required this.controller, required this.hint});
  final TextEditingController controller;
  final String hint;

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: controller,
      textCapitalization: TextCapitalization.words,
      style: AppText.body,
      decoration: _decoration(hint),
    );
  }
}

class _PhoneField extends StatelessWidget {
  const _PhoneField({required this.controller});
  final TextEditingController controller;

  @override
  Widget build(BuildContext context) {
    // Phone numbers read left-to-right even in the Arabic (RTL) UI.
    return Directionality(
      textDirection: TextDirection.ltr,
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(
              horizontal: Tokens.sLg,
              vertical: 15,
            ),
            decoration: BoxDecoration(
              color: Tokens.paper,
              borderRadius: BorderRadius.circular(Tokens.radiusM),
              border: Border.all(color: Tokens.line),
            ),
            child: Row(
              children: [
                const Icon(AppIcons.country, size: 18, color: Tokens.slate),
                const SizedBox(width: Tokens.sSm),
                Text(
                  '+964',
                  style: AppText.body.copyWith(fontWeight: FontWeight.w700),
                ),
              ],
            ),
          ),
          const SizedBox(width: Tokens.sSm),
          Expanded(
            child: TextField(
              controller: controller,
              keyboardType: TextInputType.phone,
              textDirection: TextDirection.ltr,
              textAlign: TextAlign.left,
              inputFormatters: [FilteringTextInputFormatter.digitsOnly],
              style: AppText.body,
              decoration: _decoration('7XX XXX XXXX'),
            ),
          ),
        ],
      ),
    );
  }
}

InputDecoration _decoration(String hint) => InputDecoration(
  hintText: hint,
  hintStyle: AppText.body.copyWith(color: Tokens.slate),
  filled: true,
  fillColor: Tokens.surface,
  contentPadding: const EdgeInsets.symmetric(
    horizontal: Tokens.sLg,
    vertical: Tokens.sMd,
  ),
  enabledBorder: OutlineInputBorder(
    borderRadius: BorderRadius.circular(Tokens.radiusM),
    borderSide: const BorderSide(color: Tokens.line),
  ),
  focusedBorder: OutlineInputBorder(
    borderRadius: BorderRadius.circular(Tokens.radiusM),
    borderSide: const BorderSide(color: Tokens.petrol, width: 1.5),
  ),
);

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
