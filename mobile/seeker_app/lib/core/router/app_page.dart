import 'package:flutter/cupertino.dart';
import 'package:flutter/material.dart';

import '../../shared/widgets/app_background.dart';
import '../../theme/tokens.g.dart';

/// The one page transition for every route in the app.
///
/// The incoming page is opaque — the app canvas is painted inside it, so
/// background and content slide as one unit and there is never an empty frame.
/// It slides in from the trailing edge (left in RTL) with a quick fade; the
/// page beneath drifts a quarter-width the other way and dims slightly.
/// On iOS the native edge-swipe back gesture drives the same animation.
class AppPage<T> extends Page<T> {
  const AppPage({required this.child, super.key, super.name, super.arguments});

  final Widget child;

  @override
  Route<T> createRoute(BuildContext context) => _AppPageRoute<T>(this);
}

class _AppPageRoute<T> extends PageRoute<T> {
  _AppPageRoute(AppPage<T> page) : super(settings: page);

  static final _slideIn = Tween<Offset>(
    begin: const Offset(1, 0),
    end: Offset.zero,
  ).chain(CurveTween(curve: Curves.easeOutCubic));
  static final _fadeIn = CurveTween(
    curve: const Interval(0, 0.2, curve: Curves.easeOut),
  );
  static final _slideOut = Tween<Offset>(
    begin: Offset.zero,
    end: const Offset(-0.25, 0),
  ).chain(CurveTween(curve: Curves.easeOutCubic));
  static final _dim = DecorationTween(
    begin: BoxDecoration(color: Tokens.ink.withValues(alpha: 0)),
    end: BoxDecoration(color: Tokens.ink.withValues(alpha: 0.08)),
  );

  @override
  bool get opaque => true;

  @override
  bool get maintainState => true;

  @override
  Color? get barrierColor => null;

  @override
  String? get barrierLabel => null;

  @override
  Duration get transitionDuration => const Duration(milliseconds: 320);

  @override
  Duration get reverseTransitionDuration => const Duration(milliseconds: 280);

  // The parallax only syncs with our own pages; sheets, dialogs and the photo
  // viewer leave the page beneath still.
  @override
  bool canTransitionTo(TransitionRoute<dynamic> nextRoute) =>
      nextRoute is _AppPageRoute;

  @override
  Widget buildPage(
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
  ) {
    return Semantics(
      scopesRoute: true,
      explicitChildNodes: true,
      child: AppBackground(child: (settings as AppPage<T>).child),
    );
  }

  @override
  Widget buildTransitions(
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
    Widget child,
  ) {
    final dir = Directionality.of(context);
    final platform = Theme.of(context).platform;
    if (platform == TargetPlatform.iOS || platform == TargetPlatform.macOS) {
      // Reuse Flutter's own iOS edge-swipe detector. Fed constant animations,
      // its Cupertino slide is a no-op; only the gesture (and the soft leading
      // edge shadow) remain, and the gesture drives this route's controller.
      child = CupertinoRouteTransitionMixin.buildPageTransitions<T>(
        this,
        context,
        kAlwaysCompleteAnimation,
        kAlwaysDismissedAnimation,
        child,
      );
    }
    // Follow the finger 1:1 during a swipe-back; curves only when animating.
    final linear = popGestureInProgress;
    return SlideTransition(
      position: secondaryAnimation.drive(
        linear
            ? Tween(begin: Offset.zero, end: const Offset(-0.25, 0))
            : _slideOut,
      ),
      textDirection: dir,
      transformHitTests: false,
      child: DecoratedBoxTransition(
        position: DecorationPosition.foreground,
        decoration: secondaryAnimation.drive(_dim),
        child: SlideTransition(
          position: animation.drive(
            linear
                ? Tween(begin: const Offset(1, 0), end: Offset.zero)
                : _slideIn,
          ),
          textDirection: dir,
          child: FadeTransition(
            opacity: linear
                ? kAlwaysCompleteAnimation
                : animation.drive(_fadeIn),
            child: child,
          ),
        ),
      ),
    );
  }
}
