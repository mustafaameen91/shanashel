import '../domain/project.dart';

const _img = '?w=600&h=400&fit=crop&auto=format';

/// Placeholder projects until the API exists. Plausible Baghdad developments.
const List<Project> kMockProjects = [
  Project(
    id: 'P-1',
    nameAr: 'مجمع دجلة السكني',
    districtAr: 'الكرادة',
    imageUrl: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00$_img',
    units: 420,
    status: ProjectStatus.ready,
  ),
  Project(
    id: 'P-2',
    nameAr: 'أبراج المنصور',
    districtAr: 'المنصور',
    imageUrl:
        'https://images.unsplash.com/photo-1512453979798-5ea266f8880c$_img',
    units: 180,
    status: ProjectStatus.offPlan,
  ),
  Project(
    id: 'P-3',
    nameAr: 'كمباوند زيونة الجديد',
    districtAr: 'زيونة',
    imageUrl:
        'https://images.unsplash.com/photo-1493246507139-91e8fad9978e$_img',
    units: 96,
    status: ProjectStatus.ready,
  ),
  Project(
    id: 'P-4',
    nameAr: 'حدائق الجادرية',
    districtAr: 'الجادرية',
    imageUrl:
        'https://images.unsplash.com/photo-1580587771525-78b9dba3b914$_img',
    units: 250,
    status: ProjectStatus.offPlan,
  ),
];

/// Mock: every developer shows the same projects until the API links them.
List<Project> projectsForDeveloper(String developerId) => kMockProjects;
