import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/api.dart';
import '../../core/auth.dart';
import '../../core/format.dart';
import '../../shared/widgets/sheets.dart';
import '../../theme/app_colors.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_sizes.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';

class WaTemplate {
  const WaTemplate({required this.id, required this.name, required this.body});
  final String id, name, body;

  /// Fills {name} and {phone} (the phone isolated LTR so it reads right inside Arabic).
  String fill(String clientName, String phone) =>
      body.replaceAll('{name}', clientName).replaceAll('{phone}', '\u2066${Fmt.phone(phone).replaceAll(' ', '\u00A0')}\u2069'); // LTR-isolated number
}

/// The agency's WhatsApp templates (Settings → WhatsApp on the web).
final waTemplatesProvider = FutureProvider<List<WaTemplate>>((ref) async {
  ref.watch(authProvider);
  final token = ref.read(authProvider.notifier).token;
  if (token == null) return const [];
  final data = await ref.read(apiProvider).get('/api/v1/agency/whatsapp-templates', token: token);
  return (data as List)
      .map((e) => e as Map<String, dynamic>)
      .map((j) => WaTemplate(id: j['id'] as String, name: j['name'] as String, body: j['body'] as String))
      .toList();
});

Future<void> callPhone(BuildContext context, String phone) async {
  final ok = await launchUrl(Uri.parse('tel:${Fmt.digits(phone).isEmpty ? phone : '+${Fmt.digits(phone)}'}'));
  if (!ok && context.mounted) toast(context, 'لا يمكن إجراء الاتصال من هذا الجهاز', error: true);
}

/// Every WhatsApp button: pick a template (filled with the client's name/phone), then open wa.me.
Future<void> openWhatsApp(BuildContext context, {required String name, required String phone}) async {
  final text = await showAppSheet<String>(context, (ctx) => _TemplatePicker(name: name, phone: phone));
  if (text == null) return;
  final uri = Uri.parse('https://wa.me/${Fmt.digits(phone)}${text.isEmpty ? '' : '?text=${Uri.encodeComponent(text)}'}');
  final ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
  if (!ok && context.mounted) toast(context, 'تعذّر فتح واتساب', error: true);
}

class _TemplatePicker extends ConsumerWidget {
  const _TemplatePicker({required this.name, required this.phone});
  final String name, phone;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final async = ref.watch(waTemplatesProvider);
    return SheetBody(
      title: 'رسالة واتساب',
      subtitle: '$name · اختر قالباً، يُملأ الاسم والرقم تلقائياً',
      children: [
        ...async.when(
          loading: () => const [Padding(padding: EdgeInsets.all(Tokens.sXl), child: Center(child: CircularProgressIndicator()))],
          error: (_, _) => [Text('تعذّر تحميل القوالب. يمكنك فتح محادثة فارغة.', style: AppText.caption)],
          data: (list) => [
            if (list.isEmpty) Text('لا توجد قوالب. أضفها من إعدادات واتساب في لوحة التحكم.', style: AppText.caption),
            for (final t in list)
              Padding(
                padding: const EdgeInsets.only(bottom: Tokens.sSm),
                child: Material(
                  color: Tokens.paper,
                  borderRadius: BorderRadius.circular(AppSizes.controlRadius),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(AppSizes.controlRadius),
                    onTap: () => Navigator.pop(context, t.fill(name, phone)),
                    child: Padding(
                      padding: const EdgeInsets.all(Tokens.sMd),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(t.name, style: AppText.body.copyWith(fontWeight: FontWeight.w700)),
                          const SizedBox(height: 2),
                          Text(t.fill(name, phone), maxLines: 3, overflow: TextOverflow.ellipsis, style: AppText.caption),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: Tokens.sXs),
        OutlinedButton.icon(
          onPressed: () => Navigator.pop(context, ''),
          icon: const Icon(AppIcons.whatsapp, size: AppSizes.iconSm, color: AppColors.whatsapp),
          label: const Text('محادثة بدون قالب'),
        ),
      ],
    );
  }
}

/// Call + WhatsApp pair used on every client-facing card.
class ContactButtons extends StatelessWidget {
  const ContactButtons({super.key, required this.name, required this.phone, this.compact = false});
  final String name;
  final String phone;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    if (compact) {
      return Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          _Round(icon: AppIcons.call, color: Tokens.petrol, tooltip: 'اتصال', onTap: () => callPhone(context, phone)),
          const SizedBox(width: Tokens.sXs),
          _Round(
            icon: AppIcons.whatsapp,
            color: AppColors.whatsapp,
            tooltip: 'واتساب',
            onTap: () => openWhatsApp(context, name: name, phone: phone),
          ),
        ],
      );
    }
    return Row(
      children: [
        Expanded(
          child: _Wide(icon: AppIcons.call, label: 'اتصال', color: Tokens.petrol, onTap: () => callPhone(context, phone)),
        ),
        const SizedBox(width: Tokens.sSm),
        Expanded(
          child: _Wide(
            icon: AppIcons.whatsapp,
            label: 'واتساب',
            color: AppColors.whatsapp,
            onTap: () => openWhatsApp(context, name: name, phone: phone),
          ),
        ),
      ],
    );
  }
}

class _Round extends StatelessWidget {
  const _Round({required this.icon, required this.color, required this.tooltip, required this.onTap});
  final IconData icon;
  final Color color;
  final String tooltip;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Tooltip(
    message: tooltip,
    child: Material(
      color: AppColors.tint(color, 0.1),
      shape: const CircleBorder(),
      child: InkWell(
        customBorder: const CircleBorder(),
        onTap: onTap,
        child: SizedBox.square(dimension: AppSizes.touch - 4, child: Icon(icon, size: AppSizes.iconMd, color: color)),
      ),
    ),
  );
}

class _Wide extends StatelessWidget {
  const _Wide({required this.icon, required this.label, required this.color, required this.onTap});
  final IconData icon;
  final String label;
  final Color color;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Material(
    color: AppColors.tint(color, 0.1),
    borderRadius: BorderRadius.circular(AppSizes.controlRadius),
    child: InkWell(
      borderRadius: BorderRadius.circular(AppSizes.controlRadius),
      onTap: onTap,
      child: SizedBox(
        height: AppSizes.touch,
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: AppSizes.iconSm, color: color),
            const SizedBox(width: 6),
            Text(label, style: AppText.caption.copyWith(color: color, fontWeight: FontWeight.w700)),
          ],
        ),
      ),
    ),
  );
}
