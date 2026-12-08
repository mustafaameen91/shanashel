import '../domain/broker.dart';

const _p = '?w=200&h=200&fit=crop&auto=format';

/// Placeholder brokers until the API exists. Real Arabic names.
const List<Broker> kMockBrokers = [
  Broker(
    id: 'B-1',
    name: 'مروان العزاوي',
    agencyAr: 'شركة النخبة العقارية',
    imageUrl: 'https://images.unsplash.com/photo-1560250097-0b93528c311a$_p',
    rating: 5,
    reviews: 12,
    listings: 46,
    deals: 68,
    isSuperAgent: true,
  ),
  Broker(
    id: 'B-2',
    name: 'سارة الجبوري',
    agencyAr: 'شركة دجلة للعقارات',
    imageUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2$_p',
    rating: 4.8,
    reviews: 27,
    listings: 33,
    deals: 51,
    isSuperAgent: true,
  ),
  Broker(
    id: 'B-3',
    name: 'أحمد الربيعي',
    agencyAr: 'شركة المنصور العقارية',
    imageUrl: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7$_p',
    rating: 4.5,
    reviews: 9,
    listings: 21,
    deals: 30,
    isSuperAgent: false,
  ),
  Broker(
    id: 'B-4',
    name: 'نور الحسيني',
    agencyAr: 'شركة بغداد الحديثة',
    imageUrl: 'https://images.unsplash.com/photo-1580489944761-15a19d654956$_p',
    rating: 4.9,
    reviews: 41,
    listings: 58,
    deals: 74,
    isSuperAgent: true,
  ),
  Broker(
    id: 'B-5',
    name: 'حسن الدليمي',
    agencyAr: 'شركة الكرادة العقارية',
    imageUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e$_p',
    rating: 4.2,
    reviews: 6,
    listings: 14,
    deals: 18,
    isSuperAgent: false,
  ),
  Broker(
    id: 'B-6',
    name: 'ريم العبيدي',
    agencyAr: 'شركة زيونة للعقارات',
    imageUrl: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2$_p',
    rating: 4.7,
    reviews: 19,
    listings: 39,
    deals: 45,
    isSuperAgent: false,
  ),
];

Broker? findMockBroker(String id) {
  for (final b in kMockBrokers) {
    if (b.id == id) return b;
  }
  return null;
}

List<Broker> searchBrokers(String query) {
  final q = query.trim();
  if (q.isEmpty) return kMockBrokers;
  return kMockBrokers
      .where((b) => b.name.contains(q) || b.agencyAr.contains(q))
      .toList();
}
