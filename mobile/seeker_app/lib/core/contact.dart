import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import 'l10n/l10n.dart';

/// Launches a call or WhatsApp chat for a property contact.
///
/// Uses a single placeholder tracked line for now (BUILD-DOC D3: seekers reach
/// agents through a tracked number, never a raw owner phone). The backend will
/// return the real routed number per listing later.
class Contact {
  Contact._();

  static const String phoneE164 = '+9647701234567';
  static const String whatsappNumber = '9647701234567'; // no +, for wa.me

  static Future<void> call(BuildContext context) =>
      _launch(context, Uri.parse('tel:$phoneE164'));

  static Future<void> whatsapp(BuildContext context) {
    final text = Uri.encodeComponent(context.l10n.contactWhatsappGreeting);
    return _launch(
      context,
      Uri.parse('https://wa.me/$whatsappNumber?text=$text'),
    );
  }

  static Future<void> _launch(BuildContext context, Uri uri) async {
    final messenger = ScaffoldMessenger.of(context);
    final errorLabel = context.l10n.helpLaunchError;
    final ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!ok) {
      messenger
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(errorLabel)));
    }
  }
}
