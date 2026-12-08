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

/// Short price for compact cards, e.g. "1.1 مليار د.ع" / "180 مليون د.ع" /
/// "$250K". Full figures stay on the detail page. Number bidi-isolated.
String compactPriceLabel(AppLocalizations l, num amount, String currency) {
  final cur = currency.toUpperCase() == 'USD' ? l.currencyUsd : l.currencyIqd;
  String trim(num v) {
    final s = v.toStringAsFixed(v >= 100 ? 0 : 1);
    return s.endsWith('.0') ? s.substring(0, s.length - 2) : s;
  }

  final (value, unit) = amount >= 1e9
      ? (amount / 1e9, l.unitBillion)
      : amount >= 1e6
      ? (amount / 1e6, l.unitMillion)
      : amount >= 1e4
      ? (amount / 1e3, l.unitThousand)
      : (amount, '');
  return [Fmt.iso(trim(value)), if (unit.isNotEmpty) unit, cur].join(' ');
}
