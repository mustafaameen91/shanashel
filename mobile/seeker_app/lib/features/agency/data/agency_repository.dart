import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../shared/models/listing.dart';

/// Public profile of an agency (GET /agencies/:id) with its public listings.
class AgencyProfile {
  const AgencyProfile({
    required this.id,
    required this.nameAr,
    required this.listings,
    this.logoUrl,
    this.descriptionAr,
    this.addressAr,
    this.hoursAr,
    this.serviceAreasAr,
    this.licenseNumber,
  });

  final String id;
  final String nameAr;
  final String? logoUrl;
  final String? descriptionAr;
  final String? addressAr;
  final String? hoursAr;
  final String? serviceAreasAr;
  final String? licenseNumber;
  final List<Listing> listings;

  factory AgencyProfile.fromJson(Map<String, dynamic> j) => AgencyProfile(
    id: j['id'] as String,
    nameAr: j['nameAr'] as String,
    logoUrl: j['logoUrl'] as String?,
    descriptionAr: j['descriptionAr'] as String?,
    addressAr: j['addressAr'] as String?,
    hoursAr: j['hoursAr'] as String?,
    serviceAreasAr: j['serviceAreasAr'] as String?,
    licenseNumber: j['licenseNumber'] as String?,
    listings: [
      for (final e in j['listings'] as List<dynamic>)
        Listing.fromJson(e as Map<String, dynamic>),
    ],
  );
}

final agencyProvider = FutureProvider.autoDispose.family<AgencyProfile, String>(
  (ref, id) async => AgencyProfile.fromJson(
    await ref.read(apiClientProvider).getData('/agencies/$id')
        as Map<String, dynamic>,
  ),
);
