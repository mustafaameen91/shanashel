import 'package:flutter/widgets.dart';

import '../../../core/l10n/l10n.dart';
import '../../../theme/app_icons.dart';

/// Mock, detail-only content until the API exists. Shared across listings.
class Amenity {
  const Amenity(this.icon, this.label);
  final IconData icon;
  final String label;
}

class DetailMock {
  DetailMock._();

  static List<Amenity> amenities(AppLocalizations l) => [
    Amenity(AppIcons.amFurnished, l.amFurnished),
    Amenity(AppIcons.amAc, l.amAc),
    Amenity(AppIcons.amCloset, l.amCloset),
    Amenity(AppIcons.amSecurity, l.amSecurity),
    Amenity(AppIcons.amGym, l.amGym),
    Amenity(AppIcons.amParking, l.amParking),
    Amenity(AppIcons.amElevator, l.amElevator),
    Amenity(AppIcons.amPool, l.amPool),
    Amenity(AppIcons.amGarden, l.amGarden),
  ];

  // Agent (data — not localized)
  static const agentName = 'مروان العزاوي';
  static const agentImage =
      'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=200&h=200&fit=crop&auto=format';
  static const agentRating = '5/5';
  static const agentReviews = 12;
  static const agentDeals = 68;
  static const agencyName = 'شركة النخبة العقارية';

  // Regulatory (mock)
  static const published = '٢٠ تموز ٢٠٢٦';
  static const permit = '202687000152874';
  static const license = '202400597278';
}
