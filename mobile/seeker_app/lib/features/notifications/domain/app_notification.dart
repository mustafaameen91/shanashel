import 'package:flutter/widgets.dart';

import '../../../theme/app_icons.dart';
import '../../../theme/tokens.g.dart';

/// The kind of notification, which drives its icon and accent colour.
enum NotificationKind {
  viewing(AppIcons.viewing, Tokens.petrol),
  priceDrop(AppIcons.priceDrop, Tokens.gain),
  system(AppIcons.ticket, Tokens.slate);

  const NotificationKind(this.icon, this.color);

  final IconData icon;
  final Color color;

  static NotificationKind fromName(String name) => NotificationKind.values
      .firstWhere((k) => k.name == name, orElse: () => NotificationKind.system);
}

/// One inbox item from GET /me/notifications (viewing updates, price drops on
/// favourites, support replies). Read state is kept on the device.
class AppNotification {
  const AppNotification({
    required this.id,
    required this.kind,
    required this.title,
    required this.body,
    required this.atMillis,
    this.targetType,
    this.targetId,
    this.read = false,
  });

  final String id;
  final NotificationKind kind;
  final String title;
  final String body;
  final int atMillis;
  final String? targetType; // listing | viewing | ticket
  final String? targetId;
  final bool read;

  int get daysAgo => DateTime.now()
      .difference(DateTime.fromMillisecondsSinceEpoch(atMillis))
      .inDays;

  factory AppNotification.fromJson(Map<String, dynamic> j) {
    final target = j['target'] as Map<String, dynamic>?;
    return AppNotification(
      id: j['id'] as String,
      kind: NotificationKind.fromName(j['kind'] as String),
      title: j['title'] as String,
      body: j['body'] as String,
      atMillis: j['atMillis'] as int,
      targetType: target?['type'] as String?,
      targetId: target?['id'] as String?,
    );
  }

  AppNotification copyWith({bool? read}) => AppNotification(
    id: id,
    kind: kind,
    title: title,
    body: body,
    atMillis: atMillis,
    targetType: targetType,
    targetId: targetId,
    read: read ?? this.read,
  );
}
