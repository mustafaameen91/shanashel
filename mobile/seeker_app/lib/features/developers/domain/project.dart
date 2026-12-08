/// A development project (مشروع) by a developer — a compound, tower, or
/// residential city that contains many units.
enum ProjectStatus { ready, offPlan }

class Project {
  const Project({
    required this.id,
    required this.nameAr,
    required this.districtAr,
    required this.imageUrl,
    required this.units,
    required this.status,
  });

  final String id;
  final String nameAr;
  final String districtAr;
  final String imageUrl;
  final int units; // available units in the project
  final ProjectStatus status;

  factory Project.fromJson(Map<String, dynamic> j) => Project(
    id: j['id'] as String,
    nameAr: j['nameAr'] as String,
    districtAr: j['districtAr'] as String,
    imageUrl: j['imageUrl'] as String,
    units: j['units'] as int,
    status: (j['status'] as String) == 'offPlan'
        ? ProjectStatus.offPlan
        : ProjectStatus.ready,
  );
}
