import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/contact.dart';
import '../../core/l10n/l10n.dart';
import 'controller/enquiries_controller.dart';
import 'domain/enquiry.dart';

/// Call / WhatsApp the agency behind a listing. The tap is recorded first
/// (POST /listings/:id/contact → a lead for the agency), and the number to
/// dial is the one that response returns.
Future<void> contactListing(
  BuildContext context,
  WidgetRef ref,
  String listingId,
  EnquiryChannel channel,
) async {
  final messenger = ScaffoldMessenger.of(context);
  final unavailable = context.l10n.contactUnavailable;
  final numbers = await ref
      .read(enquiriesProvider.notifier)
      .add(listingId: listingId, channel: channel);
  if (!context.mounted) return;
  final number = channel == EnquiryChannel.whatsapp
      ? numbers?.whatsapp
      : numbers?.phone;
  if (number == null || number.isEmpty) {
    messenger
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(unavailable)));
    return;
  }
  if (channel == EnquiryChannel.whatsapp) {
    await Contact.whatsapp(context, number);
  } else {
    await Contact.call(context, number);
  }
}
