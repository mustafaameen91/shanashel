import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/auth.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import 'otp_screen.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});
  static const String path = '/login';

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _phone = TextEditingController();
  bool _loading = false;

  @override
  void dispose() {
    _phone.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    var digits = _phone.text.trim();
    // Iraqi mobiles are written locally as 07XX XXX XXXX; the international
    // form drops the leading 0 (→ +964 7XX XXX XXXX).
    if (digits.startsWith('0')) digits = digits.substring(1);
    if (digits.length < 9) {
      _snack('أدخل رقم هاتف صحيح');
      return;
    }
    final phone = '+964$digits';
    setState(() => _loading = true);
    try {
      final devCode = await ref.read(authProvider.notifier).requestOtp(phone);
      if (!mounted) return;
      context.push(OtpScreen.path, extra: (phone: phone, devCode: devCode));
    } catch (_) {
      _snack('تعذّر الاتصال بالخادم');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _snack(String m) => ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(m)));

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(Tokens.sLg),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                padding: const EdgeInsets.fromLTRB(
                  Tokens.s2xl,
                  Tokens.sXl,
                  Tokens.s2xl,
                  Tokens.sXl,
                ),
                decoration: BoxDecoration(
                  color: Tokens.surface,
                  borderRadius: BorderRadius.circular(Tokens.radiusL),
                  boxShadow: [
                    BoxShadow(
                      color: Tokens.petrolDeep.withValues(alpha: 0.10),
                      blurRadius: 24,
                      offset: const Offset(0, 10),
                    ),
                  ],
                ),
                child: Image.asset(
                  'assets/brand/logo-horizontal-color.png',
                  width: 228,
                ),
              ),
              const SizedBox(height: Tokens.sXl),
              Text('تطبيق الوكيل', style: AppText.title),
              const SizedBox(height: Tokens.sXs),
              Text(
                'سجّل الدخول بحساب الشركة لتوثيق العقارات',
                style: AppText.caption.copyWith(color: Tokens.slate),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: Tokens.s2xl),
              // Phone numbers read left-to-right even in an RTL (Arabic) UI.
              Directionality(
                textDirection: TextDirection.ltr,
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: Tokens.sLg,
                        vertical: 16,
                      ),
                      decoration: BoxDecoration(
                        color: Tokens.surface,
                        borderRadius: BorderRadius.circular(Tokens.radiusM),
                        border: Border.all(color: Tokens.line),
                      ),
                      child: Text(
                        '+964',
                        style: AppText.body.copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    const SizedBox(width: Tokens.sSm),
                    Expanded(
                      child: TextField(
                        controller: _phone,
                        keyboardType: TextInputType.phone,
                        textDirection: TextDirection.ltr,
                        textAlign: TextAlign.left,
                        inputFormatters: [
                          FilteringTextInputFormatter.digitsOnly,
                        ],
                        decoration: InputDecoration(
                          hintText: '7XX XXX XXXX',
                          filled: true,
                          fillColor: Tokens.surface,
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(Tokens.radiusM),
                            borderSide: const BorderSide(color: Tokens.line),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: Tokens.sLg),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: _loading ? null : _send,
                  style: FilledButton.styleFrom(
                    backgroundColor: Tokens.petrol,
                    foregroundColor: Colors.white,
                    minimumSize: const Size.fromHeight(52),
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
                      : const Text('إرسال الرمز'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
