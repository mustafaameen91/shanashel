import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:seeker_app/app.dart';
import 'fixtures/listings_fixture.dart';
import 'package:seeker_app/features/search/data/search_repository.dart';
import 'package:seeker_app/features/search/domain/search_filters.dart';
import 'package:seeker_app/shared/models/listing.dart';
import 'package:seeker_app/shared/widgets/listing_card.dart';

/// No-delay repository so the widget test has no pending timers or network.
class _InstantRepo implements SearchRepository {
  @override
  Future<List<Listing>> search({
    String? keyword,
    String? categoryTypeAr,
    SearchFilters filters = const SearchFilters(),
  }) async => kMockListings;

  @override
  Future<Listing> byId(String id) async => kMockListings.first;

  @override
  Future<List<Listing>> byIds(String joinedIds) async => kMockListings;
}

void main() {
  setUp(() {
    // Don't hit the network for fonts during tests.
    GoogleFonts.config.allowRuntimeFetching = false;
    // In-memory shared_preferences for the favourites store.
    SharedPreferences.setMockInitialValues({});
  });

  testWidgets('Home boots RTL, shows greeting, section, and listings', (
    tester,
  ) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [searchRepositoryProvider.overrideWithValue(_InstantRepo())],
        child: const SeekerApp(),
      ),
    );
    await tester.pump(); // resolve the (instant) load

    // Greeting present and laid out right-to-left (Arabic-first).
    expect(find.text('مرحباً بك'), findsOneWidget);
    expect(
      Directionality.of(tester.element(find.text('مرحباً بك'))),
      TextDirection.rtl,
    );

    // Featured section header and listing cards rendered.
    expect(find.text('أهم العقارات'), findsOneWidget);
    expect(find.byType(ListingCard), findsWidgets);
  });
}
