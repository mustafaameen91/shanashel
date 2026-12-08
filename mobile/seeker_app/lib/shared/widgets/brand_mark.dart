import 'package:flutter/material.dart';

import '../../theme/app_shadows.dart';
import '../../theme/tokens.g.dart';

/// The Shnasheel brand mark: a petrol tile carrying a mashrabiya (shanashil)
/// lattice — drawn, not an asset, so it stays crisp at any size.
class BrandMark extends StatelessWidget {
  const BrandMark({super.key, this.size = 96, this.shadow = true});

  final double size;
  final bool shadow;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(Tokens.radiusL),
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Tokens.petrol,
            Color.lerp(Tokens.petrol, Colors.black, 0.32)!,
          ],
        ),
        boxShadow: shadow ? AppShadows.float : null,
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(Tokens.radiusL),
        child: CustomPaint(
          size: Size.square(size),
          painter: _MashrabiyaPainter(),
        ),
      ),
    );
  }
}

/// A woven diamond lattice, evoking the carved wooden shanashil windows.
class _MashrabiyaPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final line = Paint()
      ..color = Colors.white.withValues(alpha: 0.42)
      ..strokeWidth = 1.4
      ..style = PaintingStyle.stroke;
    final step = size.width / 4;

    for (double x = -size.height; x < size.width; x += step) {
      canvas.drawLine(Offset(x, 0), Offset(x + size.height, size.height), line);
    }
    for (double x = 0; x < size.width + size.height; x += step) {
      canvas.drawLine(Offset(x, 0), Offset(x - size.height, size.height), line);
    }

    final frame = Paint()
      ..color = Colors.white.withValues(alpha: 0.9)
      ..strokeWidth = 2
      ..style = PaintingStyle.stroke;
    final inset = size.width * 0.18;
    canvas.drawRRect(
      RRect.fromRectAndRadius(
        Rect.fromLTWH(
          inset,
          inset,
          size.width - inset * 2,
          size.height - inset * 2,
        ),
        const Radius.circular(6),
      ),
      frame,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
