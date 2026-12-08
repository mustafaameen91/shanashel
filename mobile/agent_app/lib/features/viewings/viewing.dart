/// A buyer-requested property viewing (معاينة) the agency manages.
class Viewing {
  const Viewing({
    required this.id,
    required this.status,
    required this.requestedAtMillis,
    required this.createdAtMillis,
    required this.listingTitle,
    required this.listingRef,
    required this.listingDistrict,
    this.note,
    this.agencyNote,
    this.outcome,
    this.seekerPhone,
    this.assignedAgentName,
    this.clientId,
    this.clientName,
  });

  final String id;
  // requested | confirmed | rescheduled | completed | no_show | cancelled | rejected
  final String status;
  final int requestedAtMillis;
  final int createdAtMillis;
  final String listingTitle;
  final String listingRef;
  final String listingDistrict;
  final String? note;
  final String? agencyNote;
  final String? outcome;
  final String? seekerPhone;
  final String? assignedAgentName;
  final String? clientId;
  final String? clientName;

  bool get isPending => status == 'requested';
  bool get isActive =>
      status == 'requested' || status == 'confirmed' || status == 'rescheduled';
  bool get isTerminal =>
      status == 'completed' ||
      status == 'no_show' ||
      status == 'cancelled' ||
      status == 'rejected';

  factory Viewing.fromJson(Map<String, dynamic> j) {
    final l = j['listing'] as Map<String, dynamic>;
    final c = j['client'] as Map<String, dynamic>?;
    return Viewing(
      id: j['id'] as String,
      status: j['status'] as String,
      requestedAtMillis: j['requestedAtMillis'] as int,
      createdAtMillis: j['createdAtMillis'] as int,
      note: j['note'] as String?,
      agencyNote: j['agencyNote'] as String?,
      outcome: j['outcome'] as String?,
      seekerPhone: j['seekerPhone'] as String?,
      assignedAgentName: j['assignedAgentName'] as String?,
      clientId: c?['id'] as String?,
      clientName: c?['name'] as String?,
      listingTitle: l['titleAr'] as String,
      listingRef: l['referenceCode'] as String,
      listingDistrict: l['districtAr'] as String,
    );
  }
}

/// Arabic label + badge intent for each status.
({String label, String tone}) viewingStatusMeta(String status) =>
    switch (status) {
      'requested' => (label: 'طلب جديد', tone: 'warn'),
      'confirmed' => (label: 'مؤكَّدة', tone: 'info'),
      'rescheduled' => (label: 'أُعيدت جدولتها', tone: 'warn'),
      'completed' => (label: 'تمّت', tone: 'ok'),
      'no_show' => (label: 'لم يحضر', tone: 'flag'),
      'cancelled' => (label: 'أُلغيت', tone: 'muted'),
      'rejected' => (label: 'مرفوضة', tone: 'flag'),
      _ => (label: status, tone: 'muted'),
    };
