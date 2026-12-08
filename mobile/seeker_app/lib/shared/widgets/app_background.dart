import 'package:flutter/material.dart';

import '../../theme/app_gradients.dart';
import '../../theme/tokens.g.dart';

/// The app-wide canvas: the dashboard's pale mint paper with a faint emerald
/// wash at the top. White cards sit on it. Screens render transparent over it.
///
/// Used both globally (behind the whole app) and to make a pushed full-screen
/// route opaque, so the route below it doesn't show through during the
/// transition.
class AppBackground extends StatelessWidget {
  const AppBackground({super.key, this.child});

  final Widget? child;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: Tokens.paper,
        gradient: AppGradients.canvas,
      ),
      child: child ?? const SizedBox.expand(),
    );
  }
}
