import '../domain/developer.dart';

const _logo = '?w=200&h=200&fit=crop&auto=format';
const _cover = '?w=800&h=500&fit=crop&auto=format';

/// Placeholder developers until the API exists. Plausible Baghdad development
/// companies with real district context — never lorem ipsum.
const List<Developer> kMockDevelopers = [
  Developer(
    id: 'D-1',
    name: 'مجموعة الحرير العقارية',
    taglineAr: 'مجمعات سكنية عصرية متكاملة الخدمات',
    logoUrl:
        'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab$_logo',
    coverUrl:
        'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00$_cover',
    projects: 8,
    units: 1240,
    establishedYear: 2009,
    isVerified: true,
  ),
  Developer(
    id: 'D-2',
    name: 'دار الإعمار العراقية',
    taglineAr: 'أبراج ووحدات فاخرة بمواصفات عالمية',
    logoUrl: 'https://images.unsplash.com/photo-1554435493-93422e8220c8$_logo',
    coverUrl:
        'https://images.unsplash.com/photo-1512453979798-5ea266f8880c$_cover',
    projects: 5,
    units: 680,
    establishedYear: 2014,
    isVerified: true,
  ),
  Developer(
    id: 'D-3',
    name: 'الرافدين للتطوير الحضري',
    taglineAr: 'تصاميم حديثة ومساحات خضراء واسعة',
    logoUrl:
        'https://images.unsplash.com/photo-1460317442991-0ec209397118$_logo',
    coverUrl:
        'https://images.unsplash.com/photo-1493246507139-91e8fad9978e$_cover',
    projects: 12,
    units: 2100,
    establishedYear: 2006,
    isVerified: true,
  ),
  Developer(
    id: 'D-4',
    name: 'مدينة دجلة السكنية',
    taglineAr: 'منتجع سكني متكامل على ضفاف دجلة',
    logoUrl:
        'https://images.unsplash.com/photo-1449844908441-8829872d2607$_logo',
    coverUrl:
        'https://images.unsplash.com/photo-1580587771525-78b9dba3b914$_cover',
    projects: 3,
    units: 320,
    establishedYear: 2017,
    isVerified: false,
  ),
  Developer(
    id: 'D-5',
    name: 'المنصور للاستثمار العقاري',
    taglineAr: 'استثمار وتطوير عقاري بخبرة عريقة',
    logoUrl:
        'https://images.unsplash.com/photo-1481253127861-534498168948$_logo',
    coverUrl:
        'https://images.unsplash.com/photo-1487958449943-2429e8be8625$_cover',
    projects: 15,
    units: 3400,
    establishedYear: 2001,
    isVerified: true,
  ),
  Developer(
    id: 'D-6',
    name: 'أبراج بغداد للتطوير',
    taglineAr: 'أبراج سكنية وتجارية في قلب العاصمة',
    logoUrl:
        'https://images.unsplash.com/photo-1449157291145-7efd050a4d0e$_logo',
    coverUrl:
        'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df$_cover',
    projects: 6,
    units: 540,
    establishedYear: 2019,
    isVerified: false,
  ),
];

Developer? findMockDeveloper(String id) {
  for (final d in kMockDevelopers) {
    if (d.id == id) return d;
  }
  return null;
}

List<Developer> searchDevelopers(String query) {
  final q = query.trim();
  if (q.isEmpty) return kMockDevelopers;
  return kMockDevelopers
      .where((d) => d.name.contains(q) || d.taglineAr.contains(q))
      .toList();
}
