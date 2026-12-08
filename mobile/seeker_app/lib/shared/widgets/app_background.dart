import 'dart:ui';

import 'package:flutter/material.dart';

import '../../theme/tokens.g.dart';

/// The app-wide blurred background image. Screens render transparent over it.
///
/// Used both globally (behind the whole app) and to make a pushed full-screen
/// route opaque, so the route below it doesn't show through during the
/// transition.
///
/// A solid [Tokens.paper] base sits under the image so there is never a black
/// frame while the asset decodes (e.g. on hot reload / restart), and
/// `gaplessPlayback` keeps the last frame on screen during a reload instead of
/// blanking to nothing.
class AppBackground extends StatelessWidget {
  const AppBackground({super.key, this.child});

  final Widget? child;

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: Tokens.paper,
      child: Stack(
        children: [
          Positioned.fill(
            child: ImageFiltered(
              imageFilter: ImageFilter.blur(
                sigmaX: 24,
                sigmaY: 24,
                tileMode: TileMode.clamp,
              ),
              child: Image.asset(
                'assets/bg.jpg',
                fit: BoxFit.cover,
                gaplessPlayback: true,
              ),
            ),
          ),
          ?child,
        ],
      ),
    );
  }
}
