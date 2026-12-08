import 'package:flutter/widgets.dart';

import 'tokens.g.dart';

/// The only two elevations in the system (BUILD-DOC section 3.5).
/// Anything more reads as decoration.
class AppShadows {
  AppShadows._();

  /// Hairline contact shadow + a soft ambient lift (white cards on the mint
  /// canvas, like the web dashboard).
  static const List<BoxShadow> card = [
    BoxShadow(
      color: Tokens.shadowCardColor,
      offset: Tokens.shadowCardOffset,
      blurRadius: Tokens.shadowCardBlur,
    ),
    BoxShadow(
      color: Tokens.shadowCardColor,
      offset: Offset(0, Tokens.sXs),
      blurRadius: Tokens.sLg,
    ),
  ];

  static const List<BoxShadow> float = [
    BoxShadow(
      color: Tokens.shadowFloatColor,
      offset: Tokens.shadowFloatOffset,
      blurRadius: Tokens.shadowFloatBlur,
    ),
  ];
}
