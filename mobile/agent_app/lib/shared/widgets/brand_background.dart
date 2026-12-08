import 'package:flutter/material.dart';

import '../../theme/tokens.g.dart';

/// App-wide brand canvas: the warm paper base with a faint mashrabiya lattice
/// (the شناشيل window screen). Painted, so it's crisp at any size and needs no
/// image asset. Screens render transparent over it.
class BrandBackground extends StatelessWidget {
  const BrandBackground({super.key, this.child});

  final Widget? child;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: const BoxDecoration(color: Tokens.paper),
      child: CustomPaint(painter: _LatticePainter(), child: child),
    );
  }
}

class _LatticePainter extends CustomPainter {
  static const double _tile = 46;

  @override
  void paint(Canvas canvas, Size size) {
    final line = Paint()
      ..color = Tokens.petrol.withValues(alpha: 0.045)
      ..strokeWidth = 1
      ..style = PaintingStyle.stroke;
    final dot = Paint()..color = Tokens.brass.withValues(alpha: 0.05);
    final h = _tile / 2;

    for (double y = 0; y <= size.height + _tile; y += _tile) {
      for (double x = 0; x <= size.width + _tile; x += _tile) {
        final path = Path()
          ..moveTo(x, y - h)
          ..lineTo(x + h, y)
          ..lineTo(x, y + h)
          ..lineTo(x - h, y)
          ..close();
        canvas.drawPath(path, line);
        canvas.drawCircle(Offset(x, y), 1.4, dot);
      }
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
