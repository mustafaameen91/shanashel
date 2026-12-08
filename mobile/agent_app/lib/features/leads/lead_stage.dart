import 'package:flutter/material.dart';

import 'lead.dart';

/// One column of an agency's lead pipeline (per track, configurable by managers).
class LeadStage {
  const LeadStage({
    required this.id,
    required this.name,
    required this.color,
    required this.colorHex,
    required this.track,
    required this.sort,
    required this.isDefault,
    required this.isWon,
    required this.isLost,
    required this.leadsCount,
  });

  final String id;
  final String name;
  final Color color;
  final String? colorHex;
  final String track;
  final int sort;
  final bool isDefault;
  final bool isWon;
  final bool isLost;
  final int leadsCount;

  /// Entry / won / lost stages are fixed per track (web rule): no delete, no reorder, no flag edits.
  bool get isLocked => isDefault || isWon || isLost;

  factory LeadStage.fromJson(Map<String, dynamic> j) => LeadStage(
    id: j['id'] as String,
    name: j['name'] as String,
    color: parseHexColor(j['color'] as String?),
    colorHex: j['color'] as String?,
    track: j['track'] as String? ?? 'SALE',
    sort: j['sort'] as int? ?? 0,
    isDefault: j['isDefault'] as bool? ?? false,
    isWon: j['isWon'] as bool? ?? false,
    isLost: j['isLost'] as bool? ?? false,
    leadsCount: j['leadsCount'] as int? ?? 0,
  );
}
