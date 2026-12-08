import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import 'l10n/l10n.dart';

/// Launches a call or WhatsApp chat. The number always comes from the API
/// (the listing's agency via POST /listings/:id/contact, or a developer's
/// published sales line); nothing is hardcoded here.
class Contact {
  Contact._();

  static Future<void> call(BuildContext context, String phoneE164) =>
      _launch(context, Uri.parse('tel:${phoneE164.replaceAll(' ', '')}'));

  static Future<void> whatsapp(BuildContext context, String number) {
    final digits = number.replaceAll(RegExp(r'[^0-9]'), '');
    final text = Uri.encodeComponent(context.l10n.contactWhatsappGreeting);
    return _launch(context, Uri.parse('https://wa.me/$digits?text=$text'));
  }

  static Future<void> _launch(BuildContext context, Uri uri) async {
    final messenger = ScaffoldMessenger.of(context);
    final errorLabel = context.l10n.helpLaunchError;
    var ok = false;
    try {
      ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
    } catch (_) {
      ok = false;
    }
    if (!ok) {
      messenger
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(errorLabel)));
    }
  }
}
