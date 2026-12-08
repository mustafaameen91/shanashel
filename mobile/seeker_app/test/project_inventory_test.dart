import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:seeker_app/core/l10n/l10n.dart';
import 'package:seeker_app/features/developers/data/inventory_provider.dart';
import 'package:seeker_app/features/developers/domain/inventory.dart';
import 'package:seeker_app/features/developers/presentation/project_detail_screen.dart';

ProjectInventory _inventory() => ProjectInventory.fromJson({
  'id': 'pr-test',
  'nameAr': 'مجمع الاختبار',
  'districtAr': 'المنصور',
  'imageUrl': '',
  'status': 'ready',
  'developerNameAr': 'شركة التطوير',
  'paymentPlans': [
    {'id': 'pp1', 'nameAr': 'خطة 20٪ مقدم', 'downPaymentPct': 20, 'months': 48, 'noteAr': 'بدون فوائد'},
  ],
  'buildings': [
    {
      'id': 'b1',
      'nameAr': 'برج A',
      'floors': 12,
      'units': [
        {'id': 'u1', 'code': 'A-304', 'floor': 3, 'propertyTypeAr': 'شقة', 'areaSize': 120, 'bedrooms': 2, 'bathrooms': 2, 'priceAmount': 185000000, 'priceCurrency': 'IQD', 'status': 'available', 'paymentPlanId': 'pp1'},
        {'id': 'u2', 'code': 'A-601', 'floor': 6, 'propertyTypeAr': 'شقة', 'areaSize': 160, 'bedrooms': 3, 'bathrooms': 3, 'priceAmount': 265000000, 'priceCurrency': 'IQD', 'status': 'sold', 'paymentPlanId': 'pp1'},
      ],
    },
  ],
});

void main() {
  setUp(() => GoogleFonts.config.allowRuntimeFetching = false);

  testWidgets('project screen renders plans, building and units', (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          projectInventoryProvider('pr-test').overrideWith((ref) => _inventory()),
        ],
        child: const MaterialApp(
          locale: Locale('ar'),
          localizationsDelegates: [
            AppLocalizations.delegate,
            GlobalMaterialLocalizations.delegate,
            GlobalWidgetsLocalizations.delegate,
            GlobalCupertinoLocalizations.delegate,
          ],
          supportedLocales: AppLocalizations.supportedLocales,
          home: ProjectDetailScreen(projectId: 'pr-test'),
        ),
      ),
    );
    await tester.pump();

    expect(find.text('خطط التقسيط'), findsOneWidget);
    expect(find.text('برج A'), findsOneWidget);
    expect(find.text('A-304'), findsOneWidget);
    expect(find.text('متاح'), findsOneWidget); // the available unit
    expect(find.text('مُباع'), findsOneWidget); // the sold unit
    expect(tester.takeException(), isNull);
  });
}
