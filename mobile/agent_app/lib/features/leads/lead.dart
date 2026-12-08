import 'package:flutter/material.dart';

/// The pipeline stage a lead currently sits in (per-agency, dynamic).
class LeadStageRef {
  const LeadStageRef({
    required this.id,
    required this.name,
    required this.color,
    required this.isWon,
    required this.isLost,
  });

  final String id;
  final String name;
  final Color color;
  final bool isWon;
  final bool isLost;

  factory LeadStageRef.fromJson(Map<String, dynamic> j) => LeadStageRef(
    id: j['id'] as String,
    name: j['name'] as String,
    color: _parseColor(j['color'] as String?),
    isWon: j['isWon'] as bool? ?? false,
    isLost: j['isLost'] as bool? ?? false,
  );
}

/// A buyer contact on one of the agency's listings, with CRM pipeline state.
class Lead {
  const Lead({
    required this.id,
    required this.channel,
    required this.createdAtMillis,
    required this.listingTitle,
    required this.listingRef,
    required this.listingDistrict,
    this.stage,
    this.seekerPhone,
    this.responseTimeSeconds,
    this.assignedAgentId,
    this.assignedAgentName,
    this.nextActionNote,
    this.nextActionAtMillis,
    this.notesCount = 0,
  });

  final String id;
  final String channel; // call | whatsapp | message
  final int createdAtMillis;
  final String listingTitle;
  final String listingRef;
  final String listingDistrict;
  final LeadStageRef? stage;
  final String? seekerPhone;
  final int? responseTimeSeconds;
  final String? assignedAgentId;
  final String? assignedAgentName;
  final String? nextActionNote;
  final int? nextActionAtMillis;
  final int notesCount;

  /// "New" = the buyer hasn't been responded to yet (stage-independent).
  bool get isNew => responseTimeSeconds == null;

  String? get stageId => stage?.id;

  factory Lead.fromJson(Map<String, dynamic> j) {
    final listing = j['listing'] as Map<String, dynamic>;
    final stage = j['stage'] as Map<String, dynamic>?;
    return Lead(
      id: j['id'] as String,
      channel: j['channel'] as String,
      createdAtMillis: j['createdAtMillis'] as int,
      stage: stage == null ? null : LeadStageRef.fromJson(stage),
      seekerPhone: j['seekerPhone'] as String?,
      responseTimeSeconds: j['responseTimeSeconds'] as int?,
      assignedAgentId: j['assignedAgentId'] as String?,
      assignedAgentName: j['assignedAgentName'] as String?,
      nextActionNote: j['nextActionNote'] as String?,
      nextActionAtMillis: j['nextActionAtMillis'] as int?,
      notesCount: j['notesCount'] as int? ?? 0,
      listingTitle: listing['titleAr'] as String,
      listingRef: listing['referenceCode'] as String,
      listingDistrict: listing['districtAr'] as String,
    );
  }
}

/// A single note in a lead's follow-up timeline.
class LeadNote {
  const LeadNote({
    required this.id,
    required this.body,
    required this.authorName,
    required this.createdAtMillis,
  });

  final String id;
  final String body;
  final String? authorName;
  final int createdAtMillis;

  factory LeadNote.fromJson(Map<String, dynamic> j) => LeadNote(
    id: j['id'] as String,
    body: j['body'] as String,
    authorName: j['authorName'] as String?,
    createdAtMillis: j['createdAtMillis'] as int,
  );
}

Color _parseColor(String? hex) {
  if (hex == null || hex.length != 7) return const Color(0xFF64748B); // slate
  return Color(int.parse('FF${hex.substring(1)}', radix: 16));
}
