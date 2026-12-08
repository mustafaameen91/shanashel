import 'project.dart';

/// A real-estate development company (مطوّر عقاري) that builds projects and
/// sells units off-plan or ready. Seeker-facing profile summary.
class Developer {
  const Developer({
    required this.id,
    required this.name,
    required this.taglineAr,
    required this.logoUrl,
    required this.coverUrl,
    required this.projects,
    required this.units,
    required this.establishedYear,
    required this.isVerified,
    this.phone,
    this.projectList = const [],
  });

  final String id;
  final String name;
  final String taglineAr;
  final String logoUrl;
  final String coverUrl;
  final int projects; // number of developments
  final int units; // available units across projects
  final int establishedYear; // 0 = unknown (hide)
  final bool isVerified; // no developer verification exists yet: always false
  final String? phone; // company sales line, detail endpoint only
  final List<Project> projectList; // list endpoint includes it

  bool get hasEstablishedYear => establishedYear > 0;

  factory Developer.fromJson(Map<String, dynamic> j) => Developer(
    id: j['id'] as String,
    name: j['name'] as String,
    taglineAr: j['taglineAr'] as String,
    logoUrl: j['logoUrl'] as String,
    coverUrl: j['coverUrl'] as String,
    projects: j['projects'] as int,
    units: j['units'] as int,
    establishedYear: j['establishedYear'] as int,
    isVerified: j['isVerified'] as bool,
    phone: j['phone'] as String?,
    projectList: [
      for (final p in (j['projectList'] as List<dynamic>? ?? const []))
        Project.fromJson(p as Map<String, dynamic>),
    ],
  );
}
