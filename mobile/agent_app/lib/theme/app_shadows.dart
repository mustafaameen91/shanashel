import 'package:flutter/widgets.dart';

import 'tokens.g.dart';

/// The only two elevations in the system (BUILD-DOC section 3.5).
/// Anything more reads as decoration.
class AppShadows {
  AppShadows._();

  static const List<BoxShadow> card = [
    BoxShadow(
      color: Tokens.shadowCardColor,
      offset: Tokens.shadowCardOffset,
      blurRadius: Tokens.shadowCardBlur,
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
