import 'package:flutter/animation.dart';

/// Motion timings beyond the token set (tokens carry sheet / skeleton / seal).
class AppMotion {
  AppMotion._();

  /// Page push / pop (AppPage). Short enough to feel instant, long enough to read direction.
  static const Duration page = Duration(milliseconds: 280);
  static const Curve pageCurve = Curves.easeOutCubic;
}
