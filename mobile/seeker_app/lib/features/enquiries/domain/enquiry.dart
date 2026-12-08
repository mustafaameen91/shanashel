import 'dart:convert';

import 'package:flutter/widgets.dart';

import '../../../core/l10n/l10n.dart';
import '../../../theme/app_icons.dart';
import '../../../theme/tokens.g.dart';

/// The three contact channels (BUILD-DOC 6.3): call, WhatsApp, in-app message.
enum EnquiryChannel {
  call(AppIcons.call, Tokens.petrol),
  whatsapp(AppIcons.whatsapp, Tokens.gain),
  message(AppIcons.message, Tokens.slate);

  const EnquiryChannel(this.icon, this.color);

  final IconData icon;
  final Color color;

  /// Localized label for the channel.
  String label(AppLocalizations l) => switch (this) {
    EnquiryChannel.call => l.channelCall,
    EnquiryChannel.whatsapp => l.channelWhatsapp,
    EnquiryChannel.message => l.channelMessage,
  };

  static EnquiryChannel fromName(String name) => EnquiryChannel.values
      .firstWhere((c) => c.name == name, orElse: () => EnquiryChannel.message);
}

/// A single enquiry the seeker made about a listing.
class Enquiry {
  const Enquiry({
    required this.id,
    required this.listingId,
    required this.channel,
    required this.createdAtMillis,
  });

  final String id;
  final String listingId;
  final EnquiryChannel channel;
  final int createdAtMillis;

  int get daysAgo {
    final created = DateTime.fromMillisecondsSinceEpoch(createdAtMillis);
    return DateTime.now().difference(created).inDays;
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'listingId': listingId,
    'channel': channel.name,
    'createdAt': createdAtMillis,
  };

  factory Enquiry.fromJson(Map<String, dynamic> j) => Enquiry(
    id: j['id'] as String,
    listingId: j['listingId'] as String,
    channel: EnquiryChannel.fromName(j['channel'] as String),
    createdAtMillis: j['createdAt'] as int,
  );

  String encode() => jsonEncode(toJson());

  static Enquiry decode(String s) =>
      Enquiry.fromJson(jsonDecode(s) as Map<String, dynamic>);
}
