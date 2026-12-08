/// A real-estate broker/agent (وسيط عقاري). Seeker-facing profile summary.
class Broker {
  const Broker({
    required this.id,
    required this.name,
    required this.agencyAr,
    required this.imageUrl,
    required this.rating,
    required this.reviews,
    required this.listings,
    required this.deals,
    required this.isSuperAgent,
  });

  final String id;
  final String name;
  final String agencyAr;
  final String imageUrl;
  final double rating; // 0..5
  final int reviews;
  final int listings;
  final int deals;
  final bool isSuperAgent;

  factory Broker.fromJson(Map<String, dynamic> j) => Broker(
    id: j['id'] as String,
    name: j['name'] as String,
    agencyAr: j['agencyAr'] as String,
    imageUrl: j['imageUrl'] as String,
    rating: (j['rating'] as num).toDouble(),
    reviews: j['reviews'] as int,
    listings: j['listings'] as int,
    deals: j['deals'] as int,
    isSuperAgent: j['isSuperAgent'] as bool,
  );
}
