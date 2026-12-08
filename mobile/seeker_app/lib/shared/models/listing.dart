/// A property listing — the central entity (BUILD-DOC 5.2).
///
/// This is the seeker-facing shape only. Fields that are INTERNAL and must never
/// reach a public client (owner_name, owner_phone — hard rule #3) are absent by
/// design: the API is expected to strip them at the serializer layer.
enum Purpose { sale, rent }

class Listing {
  const Listing({
    required this.id,
    required this.referenceCode,
    required this.titleAr,
    required this.descriptionAr,
    required this.propertyTypeAr,
    required this.purpose,
    required this.priceAmount,
    required this.priceCurrency,
    required this.bedrooms,
    required this.bathrooms,
    required this.areaSize,
    required this.districtAr,
    required this.cityAr,
    required this.agencyNameAr,
    required this.isVerified,
    required this.isFeatured,
    required this.photoCount,
    required this.postedDaysAgo,
    required this.imageUrl,
    required this.images,
    this.priceDropped = false,
    this.previousPrice,
  });

  final String id;
  final String referenceCode;
  final String titleAr;
  final String descriptionAr;
  final String propertyTypeAr;
  final Purpose purpose;
  final num priceAmount;
  final String priceCurrency; // 'IQD' | 'USD'
  final int bedrooms;
  final int bathrooms;
  final num areaSize; // square metres
  final String districtAr;
  final String cityAr;
  final String agencyNameAr;
  final bool isVerified;
  final bool isFeatured;
  final int photoCount;
  final int postedDaysAgo;
  final String imageUrl; // card thumbnail
  final List<String> images; // detail gallery (includes imageUrl)
  final bool priceDropped; // agency lowered the price recently (Task 15)
  final num? previousPrice; // the old price, when priceDropped is true

  factory Listing.fromJson(Map<String, dynamic> j) => Listing(
    id: j['id'] as String,
    referenceCode: j['referenceCode'] as String,
    titleAr: j['titleAr'] as String,
    descriptionAr: j['descriptionAr'] as String,
    propertyTypeAr: j['propertyTypeAr'] as String,
    purpose: (j['purpose'] as String) == 'rent' ? Purpose.rent : Purpose.sale,
    priceAmount: j['priceAmount'] as num,
    priceCurrency: j['priceCurrency'] as String,
    bedrooms: j['bedrooms'] as int,
    bathrooms: j['bathrooms'] as int,
    areaSize: j['areaSize'] as num,
    districtAr: j['districtAr'] as String,
    cityAr: j['cityAr'] as String,
    agencyNameAr: j['agencyNameAr'] as String,
    isVerified: j['isVerified'] as bool,
    isFeatured: j['isFeatured'] as bool,
    photoCount: j['photoCount'] as int,
    postedDaysAgo: j['postedDaysAgo'] as int,
    imageUrl: j['imageUrl'] as String,
    images: (j['images'] as List<dynamic>).cast<String>(),
    priceDropped: (j['priceDropped'] as bool?) ?? false,
    previousPrice: j['previousPrice'] as num?,
  );
}
