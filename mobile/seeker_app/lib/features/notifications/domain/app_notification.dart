import 'package:flutter/widgets.dart';

import '../../../theme/app_icons.dart';
import '../../../theme/tokens.g.dart';

/// The kind of notification, which drives its icon and accent colour.
enum NotificationKind {
  newProperty(AppIcons.home, Tokens.petrol),
  priceDrop(AppIcons.priceTag, Tokens.gain),
  alert(AppIcons.savedAlerts, Tokens.petrol),
  system(AppIcons.about, Tokens.slate);

  const NotificationKind(this.icon, this.color);

  final IconData icon;
  final Color color;
}

/// A single inbox notification. Content is provided by the backend later; for
/// now it is Arabic mock data (like listings).
class AppNotification {
  const AppNotification({
    required this.id,
    required this.kind,
    required this.title,
    required this.body,
    required this.daysAgo,
    this.read = false,
  });

  final String id;
  final NotificationKind kind;
  final String title;
  final String body;
  final int daysAgo;
  final bool read;

  AppNotification copyWith({bool? read}) => AppNotification(
    id: id,
    kind: kind,
    title: title,
    body: body,
    daysAgo: daysAgo,
    read: read ?? this.read,
  );
}
