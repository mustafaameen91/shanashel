/// A listing owned by the agent's agency (full shape for editing).
class AgencyListing {
  const AgencyListing({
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
    required this.isVerified,
    required this.isFeatured,
    required this.status,
    this.reviewState = 'approved',
    this.reviewNote,
    this.needsAvailabilityConfirm = false,
    required this.images,
    this.ownerName,
    this.ownerPhone,
  });

  final String id;
  final String referenceCode;
  final String titleAr;
  final String descriptionAr;
  final String propertyTypeAr;
  final String purpose; // sale | rent
  final num priceAmount;
  final String priceCurrency; // IQD | USD
  final int bedrooms;
  final int bathrooms;
  final int areaSize;
  final String districtAr;
  final String cityAr;
  final bool isVerified;
  final bool isFeatured;
  // draft | available | reserved | sold | rented | expired | archived
  final String status;
  // pending | approved | needs_edit | rejected
  final String reviewState;
  final String? reviewNote;
  final bool needsAvailabilityConfirm;
  final List<String> images;
  final String? ownerName;
  final String? ownerPhone;

  String get imageUrl => images.isNotEmpty ? images.first : '';

  factory AgencyListing.fromJson(Map<String, dynamic> j) => AgencyListing(
    id: j['id'] as String,
    referenceCode: j['referenceCode'] as String,
    titleAr: j['titleAr'] as String,
    descriptionAr: j['descriptionAr'] as String? ?? '',
    propertyTypeAr: j['propertyTypeAr'] as String,
    purpose: j['purpose'] as String,
    priceAmount: j['priceAmount'] as num,
    priceCurrency: j['priceCurrency'] as String,
    bedrooms: j['bedrooms'] as int? ?? 0,
    bathrooms: j['bathrooms'] as int? ?? 0,
    areaSize: j['areaSize'] as int? ?? 0,
    districtAr: j['districtAr'] as String,
    cityAr: j['cityAr'] as String? ?? 'بغداد',
    isVerified: j['isVerified'] as bool? ?? false,
    isFeatured: j['isFeatured'] as bool? ?? false,
    status: j['status'] as String? ?? 'available',
    reviewState: j['reviewState'] as String? ?? 'approved',
    reviewNote: j['reviewNote'] as String?,
    needsAvailabilityConfirm: j['needsAvailabilityConfirm'] as bool? ?? false,
    images: (j['images'] as List<dynamic>? ?? const []).cast<String>(),
    ownerName: j['ownerName'] as String?,
    ownerPhone: j['ownerPhone'] as String?,
  );
}
