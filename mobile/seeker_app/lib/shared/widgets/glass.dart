import 'dart:ui';

import 'package:flutter/material.dart';

import '../../theme/tokens.g.dart';

/// A reusable frosted-glass surface: backdrop blur + a light translucent tint +
/// a hairline edge. Use for chips, buttons, and overlays that sit on photos
/// (e.g. the للبيع/للإيجار chip and the favourite heart on a listing card).
class GlassSurface extends StatelessWidget {
  const GlassSurface({
    super.key,
    required this.child,
    this.circle = false,
    this.borderRadius = Tokens.radiusFull,
    this.padding = EdgeInsets.zero,
    this.tintAlpha = 0.28,
    this.blur = 14,
    this.borderColor,
    this.borderWidth = 1,
  });

  final Widget child;
  final bool circle;
  final double borderRadius;
  final EdgeInsetsGeometry padding;
  final double tintAlpha;
  final double blur;
  final Color? borderColor;
  final double borderWidth;

  @override
  Widget build(BuildContext context) {
    final content = BackdropFilter(
      filter: ImageFilter.blur(sigmaX: blur, sigmaY: blur),
      child: Container(
        padding: padding,
        decoration: BoxDecoration(
          color: Colors.white.withValues(alpha: tintAlpha),
          shape: circle ? BoxShape.circle : BoxShape.rectangle,
          borderRadius: circle ? null : BorderRadius.circular(borderRadius),
          border: Border.all(
            color: borderColor ?? Colors.white.withValues(alpha: 0.5),
            width: borderWidth,
          ),
        ),
        child: child,
      ),
    );

    return circle
        ? ClipOval(child: content)
        : ClipRRect(
            borderRadius: BorderRadius.circular(borderRadius),
            child: content,
          );
  }
}
