import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/api.dart';
import '../../core/auth.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';
import '../home/home_screen.dart';

typedef OtpArgs = ({String phone, String? devCode});

class OtpScreen extends ConsumerStatefulWidget {
  const OtpScreen({super.key, required this.phone, this.devCode});
  final String phone;
  final String? devCode;
  static const String path = '/otp';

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
    final code = _code.text.trim();
    if (code.length < 4) return;
    setState(() => _loading = true);
    try {
      await ref.read(authProvider.notifier).verifyOtp(widget.phone, code);
      if (!mounted) return;
      context.go(HomeScreen.path);
    } on ApiException catch (e) {
      final msg = switch (e.code) {
        'not_agency_staff' => 'هذا الحساب ليس حساب شركة',
        'network_error' => 'تعذّر الاتصال',
        _ => 'الرمز غير صحيح أو منتهي',
      };
      _snack(msg);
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
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        title: const Text('تأكيد الرقم'),
      ),
      body: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(Tokens.sLg),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                'أدخل الرمز المُرسل إلى ${widget.phone}',
                style: AppText.body.copyWith(color: Tokens.slate),
                textAlign: TextAlign.center,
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
                style: AppText.displayS.copyWith(letterSpacing: 10),
                onChanged: (v) {
                  if (v.trim().length == 6) _verify();
                },
                decoration: InputDecoration(
                  counterText: '',
                  hintText: '••••••',
                  filled: true,
                  fillColor: Tokens.surface,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(Tokens.radiusM),
                    borderSide: const BorderSide(color: Tokens.line),
                  ),
                ),
              ),
              if (widget.devCode != null) ...[
                const SizedBox(height: Tokens.sMd),
                Text(
                  'رمز التطوير: ${widget.devCode}',
                  style: AppText.caption.copyWith(color: Tokens.amber),
                ),
              ],
              const SizedBox(height: Tokens.s2xl),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: _loading ? null : _verify,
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
                      : const Text('تأكيد'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
