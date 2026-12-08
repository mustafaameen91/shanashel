/// The measurement unit for property areas. Metric (m²) is the Iraqi default;
/// imperial (ft²) is offered for expat/Gulf buyers. Stored once and applied to
/// every area shown in the app.
enum AreaUnit { metric, imperial }

/// 1 m² = 10.7639 ft².
const double _sqftPerSqm = 10.7639;

extension AreaUnitX on AreaUnit {
  /// Converts a value given in square metres to this unit.
  double convertArea(num squareMetres) => this == AreaUnit.imperial
      ? squareMetres * _sqftPerSqm
      : squareMetres.toDouble();

  /// Converts a per-square-metre rate (e.g. price/m²) to this unit's per-area
  /// rate. A square foot is smaller than a square metre, so the rate shrinks.
  double convertPerArea(num perSquareMetre) => this == AreaUnit.imperial
      ? perSquareMetre / _sqftPerSqm
      : perSquareMetre.toDouble();
}
