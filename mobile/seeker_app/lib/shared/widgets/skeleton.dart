import 'package:flutter/material.dart';

import '../../theme/tokens.g.dart';

/// Skeleton screens, not spinners, on all list views (BUILD-DOC 9).
/// A gentle shimmer that respects reduced-motion.
class SkeletonBox extends StatefulWidget {
  const SkeletonBox({
    super.key,
    this.width,
    this.height = 16,
    this.radius = Tokens.radiusS,
  });

  final double? width;
  final double height;
  final double radius;

  @override
  State<SkeletonBox> createState() => _SkeletonBoxState();
}

class _SkeletonBoxState extends State<SkeletonBox>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1100),
  )..repeat(reverse: true);

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final reduceMotion =
        MediaQuery.maybeOf(context)?.disableAnimations ?? false;
    if (reduceMotion) {
      return _box(0.5);
    }
    return AnimatedBuilder(
      animation: _c,
      builder: (_, _) => _box(0.35 + _c.value * 0.35),
    );
  }

  Widget _box(double t) => Container(
    width: widget.width,
    height: widget.height,
    decoration: BoxDecoration(
      color: Color.lerp(Tokens.line, Tokens.paper, t),
      borderRadius: BorderRadius.circular(widget.radius),
    ),
  );
}
