import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:seeker_app/core/l10n/l10n.dart';
import 'package:seeker_app/features/recommendations/listing_rail.dart';
import 'package:seeker_app/shared/models/listing.dart';

Listing _listing(String id, {bool dropped = false}) => Listing(
  id: id,
  referenceCode: 'BGD-$id',
  titleAr: 'عقار $id',
  descriptionAr: 'وصف',
  propertyTypeAr: 'شقة',
  purpose: Purpose.sale,
  priceAmount: 500000000,
  priceCurrency: 'IQD',
  bedrooms: 3,
  bathrooms: 2,
  areaSize: 150,
  districtAr: 'المنصور',
  cityAr: 'بغداد',
  agencyNameAr: 'شركة النخبة',
  isVerified: true,
  isFeatured: false,
  photoCount: 3,
  postedDaysAgo: 1,
  imageUrl: 'https://example.com/a.jpg',
  images: const ['https://example.com/a.jpg'],
  priceDropped: dropped,
  previousPrice: dropped ? 600000000 : null,
);

Widget _host(Widget child) => MaterialApp(
  locale: const Locale('ar'),
  localizationsDelegates: const [
    AppLocalizations.delegate,
    GlobalMaterialLocalizations.delegate,
    GlobalWidgetsLocalizations.delegate,
    GlobalCupertinoLocalizations.delegate,
  ],
  supportedLocales: AppLocalizations.supportedLocales,
  home: Scaffold(body: child),
);

void main() {
  setUp(() => GoogleFonts.config.allowRuntimeFetching = false);

  testWidgets('rail renders its title and a price-drop badge', (tester) async {
    await tester.pumpWidget(
      _host(
        ListingRail(
          title: 'عقارات مشابهة',
          listings: [_listing('1', dropped: true), _listing('2')],
          onOpen: (_) {},
        ),
      ),
    );
    await tester.pump();
    expect(find.text('عقارات مشابهة'), findsOneWidget);
    expect(find.text('انخفض السعر'), findsOneWidget); // only the dropped one
    expect(tester.takeException(), isNull);
  });

  testWidgets('empty rail renders nothing', (tester) async {
    await tester.pumpWidget(
      _host(ListingRail(title: 'x', listings: const [], onOpen: (_) {})),
    );
    await tester.pump();
    expect(find.text('x'), findsNothing);
  });
}
