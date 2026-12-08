/// A viewing (معاينة) the seeker booked, with its current status.
class SeekerViewing {
  const SeekerViewing({
    required this.id,
    required this.status,
    required this.requestedAtMillis,
    required this.createdAtMillis,
    required this.agencyNameAr,
    required this.listingTitle,
    required this.listingRef,
    required this.listingDistrict,
    this.listingId,
    this.note,
    this.agencyNote,
  });

  final String id;
  // requested | confirmed | rescheduled | completed | no_show | cancelled | rejected
  final String status;
  final int requestedAtMillis;
  final int createdAtMillis;
  final String agencyNameAr;
  final String listingTitle;
  final String listingRef;
  final String listingDistrict;
  final String? listingId;
  final String? note;
  final String? agencyNote;

  bool get isCancellable =>
      status == 'requested' || status == 'confirmed' || status == 'rescheduled';

  factory SeekerViewing.fromJson(Map<String, dynamic> j) {
    final l = j['listing'] as Map<String, dynamic>;
    return SeekerViewing(
      id: j['id'] as String,
      status: j['status'] as String,
      requestedAtMillis: j['requestedAtMillis'] as int,
      createdAtMillis: j['createdAtMillis'] as int,
      agencyNameAr: j['agencyNameAr'] as String? ?? '',
      note: j['note'] as String?,
      agencyNote: j['agencyNote'] as String?,
      listingTitle: l['titleAr'] as String,
      listingRef: l['referenceCode'] as String,
      listingDistrict: l['districtAr'] as String,
      listingId: l['id'] as String?,
    );
  }
}
