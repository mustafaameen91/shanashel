import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:seeker_app/core/l10n/l10n.dart';
import 'package:seeker_app/features/compare/compare_controller.dart';
import 'package:seeker_app/features/compare/compare_screen.dart';
import 'package:seeker_app/shared/models/listing.dart';

Listing _listing(String id, {required num price, required num area}) => Listing(
  id: id,
  referenceCode: 'BGD-$id',
  titleAr: 'عقار $id',
  descriptionAr: 'وصف',
  propertyTypeAr: 'شقة',
  purpose: Purpose.sale,
  priceAmount: price,
  priceCurrency: 'IQD',
  bedrooms: 3,
  bathrooms: 2,
  areaSize: area,
  districtAr: 'المنصور',
  cityAr: 'بغداد',
  agencyNameAr: 'شركة النخبة',
  isVerified: true,
  isFeatured: false,
  photoCount: 4,
  postedDaysAgo: 2,
  imageUrl: 'https://example.com/a.jpg',
  images: const ['https://example.com/a.jpg'],
);

Widget _host(ProviderContainer container) => UncontrolledProviderScope(
  container: container,
  child: MaterialApp(
    locale: const Locale('ar'),
    localizationsDelegates: const [
      AppLocalizations.delegate,
      GlobalMaterialLocalizations.delegate,
      GlobalWidgetsLocalizations.delegate,
      GlobalCupertinoLocalizations.delegate,
    ],
    supportedLocales: AppLocalizations.supportedLocales,
    home: const CompareScreen(),
  ),
);

void main() {
  setUp(() => GoogleFonts.config.allowRuntimeFetching = false);

  testWidgets('empty tray shows the empty state', (tester) async {
    final container = ProviderContainer();
    addTearDown(container.dispose);
    await tester.pumpWidget(_host(container));
    await tester.pump();
    expect(find.text('أضف عقارات للمقارنة'), findsOneWidget);
  });

  testWidgets('renders 4 listings side by side without overflow', (
    tester,
  ) async {
    final container = ProviderContainer();
    addTearDown(container.dispose);
    final notifier = container.read(compareProvider.notifier);
    notifier.toggle(_listing('1', price: 900000000, area: 120));
    notifier.toggle(_listing('2', price: 750000000, area: 180)); // cheapest
    notifier.toggle(_listing('3', price: 800000000, area: 200)); // largest
    notifier.toggle(_listing('4', price: 850000000, area: 140));

    await tester.pumpWidget(_host(container));
    await tester.pump();

    // Label column rendered.
    expect(find.text('السعر'), findsOneWidget);
    expect(find.text('المساحة'), findsOneWidget);
    // Each listing's title present.
    expect(find.text('عقار 1'), findsOneWidget);
    expect(find.text('عقار 4'), findsOneWidget);
    // The 5th toggle is rejected (cap of 4).
    final added = notifier.toggle(_listing('5', price: 1, area: 1));
    expect(added, isFalse);
    // No layout overflow exceptions.
    expect(tester.takeException(), isNull);
  });
}
