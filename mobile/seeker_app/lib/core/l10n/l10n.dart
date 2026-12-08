import 'package:flutter/widgets.dart';

import '../../l10n/app_localizations.dart';
import '../format/fmt.dart';
import '../units/area_unit.dart';

export '../../l10n/app_localizations.dart';

/// `context.l10n.someKey` shorthand for the generated AppLocalizations.
extension L10nX on BuildContext {
  AppLocalizations get l10n => AppLocalizations.of(this);
}

/// Localized relative freshness, e.g. "3 days ago" / "منذ 3 أيام".
String freshnessLabel(AppLocalizations l, int days) {
  if (days <= 0) return l.freshToday;
  if (days == 1) return l.freshDay;
  if (days == 2) return l.freshTwoDays;
  return l.freshDays(Fmt.number(days));
}

/// Localized area in the chosen [unit], e.g. "140 m²" / "1,507 ft²"
/// (number bidi-isolated). Input is always square metres.
String areaLabel(AppLocalizations l, num squareMeters, AreaUnit unit) {
  final value = unit.convertArea(squareMeters).round();
  final suffix = unit == AreaUnit.imperial ? l.areaUnitImperial : l.areaUnit;
  return '${Fmt.number(value)} $suffix';
}

/// The "per m²" / "per ft²" caption for the chosen [unit].
String perAreaLabel(AppLocalizations l, AreaUnit unit) =>
    unit == AreaUnit.imperial ? l.statPerSqft : l.statPerM2;

/// The "Price per m²" / "Price per ft²" field label for the chosen [unit].
String pricePerAreaField(AppLocalizations l, AreaUnit unit) =>
    unit == AreaUnit.imperial ? l.fieldPricePerSqft : l.fieldPricePerM2;

/// Converts a per-m² price to the chosen [unit] and formats it, bidi-isolated.
String perAreaPrice(num perSquareMetre, AreaUnit unit) =>
    Fmt.number(unit.convertPerArea(perSquareMetre).round());
