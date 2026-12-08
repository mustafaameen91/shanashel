import 'package:flutter/material.dart';

/// Client contact embedded in leads, board cards, follow-ups.
class ClientRef {
  const ClientRef({required this.id, required this.name, required this.phone});
  final String id;
  final String name;
  final String phone;

  factory ClientRef.fromJson(Map<String, dynamic> j) => ClientRef(
    id: j['id'] as String? ?? '',
    name: j['name'] as String? ?? 'عميل',
    phone: j['phone'] as String? ?? '',
  );
}

/// The pipeline stage a lead currently sits in (per-agency, per-track).
class LeadStageRef {
  const LeadStageRef({
    required this.id,
    required this.name,
    required this.color,
    this.isDefault = false,
    required this.isWon,
    required this.isLost,
  });

  final String id;
  final String name;
  final Color color;
  final bool isDefault;
  final bool isWon;
  final bool isLost;

  bool get isLocked => isDefault || isWon || isLost;

  factory LeadStageRef.fromJson(Map<String, dynamic> j) => LeadStageRef(
    id: j['id'] as String,
    name: j['name'] as String,
    color: parseHexColor(j['color'] as String?),
    isDefault: j['isDefault'] as bool? ?? false,
    isWon: j['isWon'] as bool? ?? false,
    isLost: j['isLost'] as bool? ?? false,
  );
}

/// Lead sources (web SOURCES) with Arabic labels (web sourceLabel).
const leadSources = <String, String>{
  'LISTING': 'إعلان شناشيل',
  'WALK_IN': 'زيارة المكتب',
  'PHONE': 'اتصال',
  'WHATSAPP': 'واتساب',
  'META_ADS': 'إعلانات ميتا',
  'REFERRAL': 'إحالة',
  'IMPORT': 'استيراد',
  'EXHIBITION': 'معرض',
  'OTHER': 'أخرى',
};

String trackLabel(String track) => track == 'RENT' ? 'إيجار' : 'بيع';

/// A CRM lead (one record per client enquiry, on the SALE or RENT track).
class Lead {
  const Lead({
    required this.id,
    required this.channel,
    required this.source,
    required this.track,
    required this.client,
    required this.createdAtMillis,
    required this.listingTitle,
    required this.listingRef,
    required this.listingDistrict,
    this.listingId,
    this.stage,
    this.respondedAtMillis,
    this.responseTimeSeconds,
    this.slaDueAtMillis,
    this.assignedAgentId,
    this.assignedAgentName,
    this.nextActionNote,
    this.nextActionAtMillis,
    this.notesCount = 0,
    this.interest,
    this.budgetIqd,
    this.valueIqd,
    this.stars = 0,
    this.expectedClose,
    this.lostReason,
    this.closedAtMillis,
    this.reassignmentCount = 0,
    this.projectId,
    this.projectName,
  });

  final String id;
  final String channel; // call | whatsapp | message
  final String source;
  final String track; // SALE | RENT
  final ClientRef client;
  final int createdAtMillis;
  final String listingTitle;
  final String listingRef;
  final String listingDistrict;
  final String? listingId;
  final LeadStageRef? stage;
  final int? respondedAtMillis;
  final int? responseTimeSeconds;
  final int? slaDueAtMillis;
  final String? assignedAgentId;
  final String? assignedAgentName;
  final String? nextActionNote;
  final int? nextActionAtMillis;
  final int notesCount;
  final String? interest;
  final num? budgetIqd;
  final num? valueIqd;
  final int stars;
  final String? expectedClose; // yyyy-mm-dd
  final String? lostReason;
  final int? closedAtMillis;
  final int reassignmentCount;
  final String? projectId;
  final String? projectName;

  bool get isClosed => closedAtMillis != null;

  /// Waiting = not contacted yet and still open.
  bool get isNew => respondedAtMillis == null && !isClosed;

  bool get followUpDue {
    final n = nextActionAtMillis;
    if (n == null || isClosed) return false;
    final end = DateTime.now();
    return n <= DateTime(end.year, end.month, end.day, 23, 59, 59).millisecondsSinceEpoch;
  }

  bool get slaOverdue => isNew && slaDueAtMillis != null && slaDueAtMillis! < DateTime.now().millisecondsSinceEpoch;

  String? get stageId => stage?.id;

  /// What the client is asking about: project, else listing/interest stand-in.
  String get subject => projectName ?? listingTitle;

  factory Lead.fromJson(Map<String, dynamic> j) {
    final listing = j['listing'] as Map<String, dynamic>? ?? const {};
    final stage = j['stage'] as Map<String, dynamic>?;
    final project = j['project'] as Map<String, dynamic>?;
    final client = j['client'] as Map<String, dynamic>?;
    return Lead(
      id: j['id'] as String,
      channel: j['channel'] as String? ?? 'message',
      source: j['source'] as String? ?? 'OTHER',
      track: j['track'] as String? ?? 'SALE',
      client: client != null
          ? ClientRef.fromJson(client)
          : ClientRef(id: '', name: 'عميل', phone: j['seekerPhone'] as String? ?? ''),
      createdAtMillis: j['createdAtMillis'] as int,
      stage: stage == null ? null : LeadStageRef.fromJson(stage),
      respondedAtMillis: j['respondedAtMillis'] as int?,
      responseTimeSeconds: j['responseTimeSeconds'] as int?,
      slaDueAtMillis: j['slaDueAtMillis'] as int?,
      assignedAgentId: j['assignedAgentId'] as String?,
      assignedAgentName: j['assignedAgentName'] as String?,
      nextActionNote: j['nextActionNote'] as String?,
      nextActionAtMillis: j['nextActionAtMillis'] as int?,
      notesCount: j['notesCount'] as int? ?? 0,
      interest: j['interest'] as String?,
      budgetIqd: j['budgetIqd'] as num?,
      valueIqd: j['valueIqd'] as num?,
      stars: j['stars'] as int? ?? 0,
      expectedClose: j['expectedClose'] as String?,
      lostReason: j['lostReason'] as String?,
      closedAtMillis: j['closedAtMillis'] as int?,
      reassignmentCount: j['reassignmentCount'] as int? ?? 0,
      projectId: project?['id'] as String?,
      projectName: project?['nameAr'] as String?,
      listingId: listing['id'] as String?,
      listingTitle: listing['titleAr'] as String? ?? '',
      listingRef: listing['referenceCode'] as String? ?? '',
      listingDistrict: listing['districtAr'] as String? ?? '',
    );
  }
}

/// One activity on a lead/client timeline (note, call, follow-up, stage change, ...).
class Activity {
  const Activity({
    required this.id,
    required this.type,
    required this.body,
    required this.createdAtMillis,
    this.authorName,
    this.authorId,
    this.leadId,
    this.clientId,
    this.dueAtMillis,
    this.isDone = false,
  });

  final String id;
  final String type; // NOTE | CALL | WHATSAPP | MEETING | VIEWING | OTHER | STAGE_CHANGE | ASSIGNMENT | SYSTEM
  final String body;
  final int createdAtMillis;
  final String? authorName;
  final String? authorId;
  final String? leadId;
  final String? clientId;
  final int? dueAtMillis;
  final bool isDone;

  bool get isFollowUp => dueAtMillis != null;

  factory Activity.fromJson(Map<String, dynamic> j) => Activity(
    id: j['id'] as String,
    type: j['type'] as String? ?? 'NOTE',
    body: j['body'] as String? ?? '',
    createdAtMillis: j['createdAtMillis'] as int,
    authorName: j['authorName'] as String?,
    authorId: j['authorId'] as String?,
    leadId: j['leadId'] as String?,
    clientId: j['clientId'] as String?,
    dueAtMillis: j['dueAtMillis'] as int?,
    isDone: j['isDone'] as bool? ?? false,
  );
}

/// Activity types the user can log (web addActivity).
const activityTypes = <String, String>{
  'NOTE': 'ملاحظة',
  'CALL': 'اتصال',
  'WHATSAPP': 'واتساب',
  'MEETING': 'اجتماع',
  'VIEWING': 'معاينة',
  'OTHER': 'أخرى',
};

String activityLabel(String type) => switch (type) {
  'STAGE_CHANGE' => 'تغيير مرحلة',
  'ASSIGNMENT' => 'إسناد',
  'SYSTEM' => 'النظام',
  _ => activityTypes[type] ?? type,
};

Color parseHexColor(String? hex) {
  if (hex == null || hex.length != 7) return const Color(0xFF5B6B68); // Tokens.slate
  return Color(int.parse('FF${hex.substring(1)}', radix: 16));
}
