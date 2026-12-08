/// A support request / complaint / listing report the user raised.
class SeekerTicket {
  const SeekerTicket({
    required this.id,
    required this.kind,
    required this.subject,
    required this.body,
    required this.status,
    required this.createdAtMillis,
    this.adminNote,
  });

  final String id;
  final String kind; // report_listing | complaint | support
  final String subject;
  final String body;
  final String status; // open | in_progress | resolved | closed
  final int createdAtMillis;
  final String? adminNote;

  factory SeekerTicket.fromJson(Map<String, dynamic> j) => SeekerTicket(
    id: j['id'] as String,
    kind: j['kind'] as String,
    subject: j['subject'] as String,
    body: j['body'] as String,
    status: j['status'] as String,
    createdAtMillis: j['createdAtMillis'] as int,
    adminNote: j['adminNote'] as String?,
  );
}
