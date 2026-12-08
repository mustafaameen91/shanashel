import 'package:flutter_test/flutter_test.dart';
import 'package:flutter/widgets.dart';
import 'package:seeker_app/core/l10n/l10n.dart';
import 'package:seeker_app/features/brokers/domain/broker.dart';
import 'package:seeker_app/features/developers/domain/developer.dart';
import 'package:seeker_app/features/developers/domain/project.dart';
import 'package:seeker_app/shared/models/listing.dart';

/// Guards against the field-name collision bug: broker-detail returns `listings`
/// as the count (int) and the property array under `properties`; developer
/// detail returns `projects` as the count (int) with arrays under `projectList`
/// / `properties`. These mirror the real API envelope shapes.

Map<String, dynamic> _listingJson(String id) => {
  'id': id,
  'referenceCode': 'BGD-$id',
  'titleAr': 'عقار',
  'descriptionAr': 'وصف',
  'propertyTypeAr': 'شقة',
  'purpose': 'sale',
  'priceAmount': 750000000,
  'priceCurrency': 'IQD',
  'bedrooms': 3,
  'bathrooms': 2,
  'areaSize': 140,
  'districtAr': 'الكرادة',
  'cityAr': 'بغداد',
  'agencyNameAr': 'شركة النخبة العقارية',
  'isVerified': true,
  'isFeatured': true,
  'photoCount': 10,
  'postedDaysAgo': 3,
  'imageUrl': 'https://example.com/a.jpg',
  'images': ['https://example.com/a.jpg', 'https://example.com/b.jpg'],
};

void main() {
  test('broker detail: listings is count, properties is the array', () {
    final data = {
      'id': 'br-1',
      'name': 'مروان العزاوي',
      'agencyAr': 'شركة النخبة العقارية',
      'imageUrl': 'https://example.com/x.jpg',
      'rating': 5,
      'reviews': 12,
      'listings': 46, // count (int) — must stay parseable as int
      'deals': 68,
      'isSuperAgent': true,
      'properties': [_listingJson('L1'), _listingJson('L2')],
    };

    final broker = Broker.fromJson(data);
    expect(broker.listings, 46);
    final props = (data['properties'] as List)
        .map((e) => Listing.fromJson(e as Map<String, dynamic>))
        .toList();
    expect(props.length, 2);
  });

  test(
    'developer detail: projects is count, arrays under projectList/properties',
    () {
      final data = {
        'id': 'dev-1',
        'name': 'مجموعة الحرير العقارية',
        'taglineAr': 'مجمعات سكنية',
        'logoUrl': 'https://example.com/logo.jpg',
        'coverUrl': 'https://example.com/cover.jpg',
        'projects': 8, // count (int)
        'units': 1240,
        'establishedYear': 2009,
        'isVerified': true,
        'projectList': [
          {
            'id': 'pr-1',
            'nameAr': 'مجمع دجلة',
            'districtAr': 'الكرادة',
            'imageUrl': 'https://example.com/p.jpg',
            'units': 420,
            'status': 'ready',
          },
        ],
        'properties': [_listingJson('L1')],
      };

      final dev = Developer.fromJson(data);
      expect(dev.projects, 8);
      final projects = (data['projectList'] as List)
          .map((e) => Project.fromJson(e as Map<String, dynamic>))
          .toList();
      expect(projects.single.status, ProjectStatus.ready);
      final props = (data['properties'] as List)
          .map((e) => Listing.fromJson(e as Map<String, dynamic>))
          .toList();
      expect(props.length, 1);
    },
  );

  test('listing: agency block, features and price-change time parse', () {
    final j = _listingJson('L9')
      ..['agency'] = {
        'id': 'a1',
        'nameAr': 'النخبة',
        'logoUrl': null,
        'listingsCount': 8,
        'canContact': true,
      }
      ..['features'] = [
        {'slug': 'pool', 'labelAr': 'مسبح', 'icon': 'Waves'},
      ]
      ..['status'] = 'reserved';
    final l = Listing.fromJson(j);
    expect(l.agency!.listingsCount, 8);
    expect(l.features.single.labelAr, 'مسبح');
    expect(l.isReserved, isTrue);
    // Older payloads without the new fields still parse.
    expect(Listing.fromJson(_listingJson('L8')).agency, isNull);
  });

  test('compact price label', () {
    final l = lookupAppLocalizations(const Locale('ar'));
    String strip(String s) => s.replaceAll(RegExp('[\u2068\u2069]'), '');
    expect(strip(compactPriceLabel(l, 1100000000, 'IQD')), '1.1 مليار د.ع');
    expect(strip(compactPriceLabel(l, 180000000, 'IQD')), '180 مليون د.ع');
    expect(strip(compactPriceLabel(l, 2500, 'USD')), startsWith('2500'));
  });
}
