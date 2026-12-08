import 'package:intl/intl.dart';

/// Number, price and bidirectional-text formatting — one place.
///
/// HARD RULE #2 (BUILD-DOC I.5): all numbers, prices, phone numbers and
/// reference codes must be bidi-isolated so they never render backwards inside
/// Arabic (RTL) text. In HTML that is `<bdi>`; in Flutter we wrap the string in
/// Unicode FSI ... PDI isolate marks. Use [Fmt.price] / [Fmt.number] / [Fmt.iso]
/// for every numeric string shown in the UI.
class Fmt {
  Fmt._();

  /// OPEN QUESTION U3 (unresolved): numeral system — Western (3) vs
  /// Arabic-Indic (٣). BUILD-DOC recommends Western with Arabic UI, so that is
  /// the provisional default. It is deliberately isolated to this one constant:
  /// switching to 'ar' flips digits app-wide. Do NOT resolve U3 in code.
  static const String _numLocale = 'en';

  /// First Strong Isolate (U+2068) ... Pop Directional Isolate (U+2069).
  /// The `<bdi>` equivalent. Built from char codes to keep the source ASCII-clean.
  static final String _fsi = String.fromCharCode(0x2068);
  static final String _pdi = String.fromCharCode(0x2069);
  static String iso(String s) => '$_fsi$s$_pdi';

  /// Grouped integer, e.g. 750000000 -> "750,000,000", bidi-isolated.
  static String number(num value) =>
      iso(NumberFormat.decimalPattern(_numLocale).format(value));

  /// Price with currency label. IQD primary, USD secondary (BUILD-DOC 4.1).
  static String price(num amount, String currency) {
    final n = NumberFormat.decimalPattern(_numLocale).format(amount);
    final label = switch (currency.toUpperCase()) {
      'USD' => '\$',
      _ => 'د.ع',
    };
    // Isolate the number; keep the Arabic currency word outside the isolate.
    return '${iso(n)} $label';
  }

  /// Area, e.g. 140 -> "140 م²" (number isolated).
  static String area(num squareMeters) =>
      '${iso(NumberFormat.decimalPattern(_numLocale).format(squareMeters))} م²';

  /// Relative freshness in Arabic, e.g. "منذ ٣ أيام" but with Western digits.
  static String daysAgo(int days) {
    if (days <= 0) return 'اليوم';
    if (days == 1) return 'منذ يوم';
    if (days == 2) return 'منذ يومين';
    if (days <= 10) return 'منذ ${iso('$days')} أيام';
    return 'منذ ${iso('$days')} يوماً';
  }
}
