import 'dart:convert';

import 'package:flutter/widgets.dart';

import '../../../core/l10n/l10n.dart';
import '../../../theme/app_icons.dart';

/// What the seeker wants to be alerted about when it posts a new property.
enum AlertTargetType {
  broker(AppIcons.broker),
  developer(AppIcons.developers),
  project(AppIcons.project);

  const AlertTargetType(this.icon);
  final IconData icon;

  String label(AppLocalizations l) => switch (this) {
    AlertTargetType.broker => l.alertTypeBroker,
    AlertTargetType.developer => l.alertTypeDeveloper,
    AlertTargetType.project => l.alertTypeProject,
  };

  static AlertTargetType fromName(String name) => AlertTargetType.values
      .firstWhere((t) => t.name == name, orElse: () => AlertTargetType.broker);
}

/// How often the seeker wants to be notified.
enum AlertFrequency {
  daily,
  everyThreeDays,
  weekly;

  String label(AppLocalizations l) => switch (this) {
    AlertFrequency.daily => l.freqDaily,
    AlertFrequency.everyThreeDays => l.freqEveryThreeDays,
    AlertFrequency.weekly => l.freqWeekly,
  };

  static AlertFrequency fromName(String name) => AlertFrequency.values
      .firstWhere((f) => f.name == name, orElse: () => AlertFrequency.weekly);
}

/// A saved alert: notify me [frequency] when [targetName] (a [type]) posts a
/// new property. Persisted locally.
class SavedAlert {
  const SavedAlert({
    required this.id,
    required this.type,
    required this.targetId,
    required this.targetName,
    required this.frequency,
    this.targetImage,
  });

  final String id;
  final AlertTargetType type;
  final String targetId;
  final String targetName;
  final AlertFrequency frequency;
  final String? targetImage;

  Map<String, dynamic> toJson() => {
    'id': id,
    'type': type.name,
    'targetId': targetId,
    'targetName': targetName,
    'frequency': frequency.name,
    'targetImage': targetImage,
  };

  factory SavedAlert.fromJson(Map<String, dynamic> j) => SavedAlert(
    id: j['id'] as String,
    type: AlertTargetType.fromName(j['type'] as String),
    targetId: j['targetId'] as String,
    targetName: j['targetName'] as String,
    frequency: AlertFrequency.fromName(j['frequency'] as String),
    targetImage: j['targetImage'] as String?,
  );

  String encode() => jsonEncode(toJson());

  static SavedAlert decode(String s) =>
      SavedAlert.fromJson(jsonDecode(s) as Map<String, dynamic>);
}
