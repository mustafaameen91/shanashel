import 'package:flutter/widgets.dart';

import 'tokens.g.dart';

/// Elevations. `card` = the dashboard's soft card shadow; `float` = sheets/dragged cards.
class AppShadows {
  AppShadows._();

  static const List<BoxShadow> card = [
    BoxShadow(
      color: Tokens.shadowCardColor,
      offset: Tokens.shadowCardOffset,
      blurRadius: Tokens.shadowCardBlur,
    ),
    BoxShadow(
      color: Tokens.shadowCardColor,
      offset: Offset(0, 6),
      blurRadius: 18,
      spreadRadius: -6,
    ),
  ];

  static const List<BoxShadow> float = [
    BoxShadow(
      color: Tokens.shadowFloatColor,
      offset: Tokens.shadowFloatOffset,
      blurRadius: Tokens.shadowFloatBlur,
    ),
  ];

  /// Gradient stat tiles (web: 0 12px 28px -14px ink/45%).
  static const List<BoxShadow> stat = [
    BoxShadow(
      color: Color(0x730F1F1C),
      offset: Offset(0, 12),
      blurRadius: 28,
      spreadRadius: -14,
    ),
  ];

  /// Primary gradient button (web: 0 6px 16px -8px petrol/60%).
  static const List<BoxShadow> primary = [
    BoxShadow(
      color: Color(0x990F766E),
      offset: Offset(0, 6),
      blurRadius: 16,
      spreadRadius: -8,
    ),
  ];

  /// Page header once content scrolls under it: a soft drop below the bar.
  static const List<BoxShadow> header = [
    BoxShadow(
      color: Tokens.shadowFloatColor,
      offset: Offset(0, 4),
      blurRadius: 12,
      spreadRadius: -6,
    ),
  ];
}
