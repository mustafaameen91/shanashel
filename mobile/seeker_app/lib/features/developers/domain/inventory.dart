// Project inventory models (Task 17): a project exposes payment plans and a
// building → unit hierarchy.

enum UnitStatus { available, reserved, sold }

UnitStatus _unitStatus(String s) => switch (s) {
  'reserved' => UnitStatus.reserved,
  'sold' => UnitStatus.sold,
  _ => UnitStatus.available,
};

class PaymentPlan {
  const PaymentPlan({
    required this.id,
    required this.nameAr,
    required this.downPaymentPct,
    required this.months,
    this.noteAr,
  });

  final String id;
  final String nameAr;
  final int downPaymentPct;
  final int months;
  final String? noteAr;

  /// Monthly installment for a unit [price]: the financed part (after the down
  /// payment) spread over [months].
  num monthlyFor(num price) {
    if (months <= 0) return 0;
    final financed = price * (100 - downPaymentPct) / 100;
    return financed / months;
  }

  num downPaymentFor(num price) => price * downPaymentPct / 100;

  factory PaymentPlan.fromJson(Map<String, dynamic> j) => PaymentPlan(
    id: j['id'] as String,
    nameAr: j['nameAr'] as String,
    downPaymentPct: j['downPaymentPct'] as int,
    months: j['months'] as int,
    noteAr: j['noteAr'] as String?,
  );
}

class Unit {
  const Unit({
    required this.id,
    required this.code,
    required this.floor,
    required this.propertyTypeAr,
    required this.areaSize,
    required this.bedrooms,
    required this.bathrooms,
    required this.priceAmount,
    required this.priceCurrency,
    required this.status,
    this.paymentPlanId,
  });

  final String id;
  final String code;
  final int floor;
  final String propertyTypeAr;
  final num areaSize;
  final int bedrooms;
  final int bathrooms;
  final num priceAmount;
  final String priceCurrency;
  final UnitStatus status;
  final String? paymentPlanId;

  factory Unit.fromJson(Map<String, dynamic> j) => Unit(
    id: j['id'] as String,
    code: j['code'] as String,
    floor: j['floor'] as int,
    propertyTypeAr: j['propertyTypeAr'] as String,
    areaSize: j['areaSize'] as num,
    bedrooms: j['bedrooms'] as int,
    bathrooms: j['bathrooms'] as int,
    priceAmount: j['priceAmount'] as num,
    priceCurrency: j['priceCurrency'] as String,
    status: _unitStatus(j['status'] as String),
    paymentPlanId: j['paymentPlanId'] as String?,
  );
}

class Building {
  const Building({
    required this.id,
    required this.nameAr,
    required this.units,
    this.floors,
  });

  final String id;
  final String nameAr;
  final int? floors;
  final List<Unit> units;

  int get availableCount =>
      units.where((u) => u.status == UnitStatus.available).length;

  factory Building.fromJson(Map<String, dynamic> j) => Building(
    id: j['id'] as String,
    nameAr: j['nameAr'] as String,
    floors: j['floors'] as int?,
    units: (j['units'] as List)
        .map((e) => Unit.fromJson(e as Map<String, dynamic>))
        .toList(),
  );
}

class ProjectInventory {
  const ProjectInventory({
    required this.id,
    required this.nameAr,
    required this.districtAr,
    required this.imageUrl,
    required this.status, // 'ready' | 'offPlan'
    required this.developerNameAr,
    required this.paymentPlans,
    required this.buildings,
  });

  final String id;
  final String nameAr;
  final String districtAr;
  final String imageUrl;
  final String status;
  final String developerNameAr;
  final List<PaymentPlan> paymentPlans;
  final List<Building> buildings;

  PaymentPlan? planById(String? id) {
    if (id == null) return null;
    for (final p in paymentPlans) {
      if (p.id == id) return p;
    }
    return null;
  }

  factory ProjectInventory.fromJson(Map<String, dynamic> j) => ProjectInventory(
    id: j['id'] as String,
    nameAr: j['nameAr'] as String,
    districtAr: j['districtAr'] as String,
    imageUrl: j['imageUrl'] as String,
    status: j['status'] as String,
    developerNameAr: j['developerNameAr'] as String,
    paymentPlans: (j['paymentPlans'] as List)
        .map((e) => PaymentPlan.fromJson(e as Map<String, dynamic>))
        .toList(),
    buildings: (j['buildings'] as List)
        .map((e) => Building.fromJson(e as Map<String, dynamic>))
        .toList(),
  );
}
