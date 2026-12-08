import 'package:flutter/material.dart';

/// One column of an agency's lead pipeline (configurable per company).
class LeadStage {
  const LeadStage({
    required this.id,
    required this.name,
    required this.color,
    required this.colorHex,
    required this.sort,
    required this.isDefault,
    required this.isWon,
    required this.isLost,
    required this.leadsCount,
  });

  final String id;
  final String name;
  final Color color;

  /// The raw #RRGGBB used by the editor swatch (null → slate default).
  final String? colorHex;
  final int sort;
  final bool isDefault;
  final bool isWon;
  final bool isLost;
  final int leadsCount;

  factory LeadStage.fromJson(Map<String, dynamic> j) => LeadStage(
    id: j['id'] as String,
    name: j['name'] as String,
    color: _parseColor(j['color'] as String?),
    colorHex: j['color'] as String?,
    sort: j['sort'] as int? ?? 0,
    isDefault: j['isDefault'] as bool? ?? false,
    isWon: j['isWon'] as bool? ?? false,
    isLost: j['isLost'] as bool? ?? false,
    leadsCount: j['leadsCount'] as int? ?? 0,
  );
}

Color _parseColor(String? hex) {
  if (hex == null || hex.length != 7) return const Color(0xFF64748B);
  return Color(int.parse('FF${hex.substring(1)}', radix: 16));
}
