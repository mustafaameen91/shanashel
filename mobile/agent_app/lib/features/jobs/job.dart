/// A listing that needs an on-site verification capture.
class Job {
  const Job({
    required this.id,
    required this.referenceCode,
    required this.titleAr,
    required this.propertyTypeAr,
    required this.districtAr,
    required this.cityAr,
    required this.imageUrl,
  });

  final String id;
  final String referenceCode;
  final String titleAr;
  final String propertyTypeAr;
  final String districtAr;
  final String cityAr;
  final String imageUrl;

  factory Job.fromJson(Map<String, dynamic> j) {
    final images = (j['images'] as List<dynamic>? ?? const []).cast<String>();
    return Job(
      id: j['id'] as String,
      referenceCode: j['referenceCode'] as String,
      titleAr: j['titleAr'] as String,
      propertyTypeAr: j['propertyTypeAr'] as String,
      districtAr: j['districtAr'] as String,
      cityAr: j['cityAr'] as String,
      imageUrl: images.isNotEmpty ? images.first : '',
    );
  }
}
