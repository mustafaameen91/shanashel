import 'package:flutter/cupertino.dart';

import '../theme/app_colors.dart';
import '../theme/app_motion.dart';
import 'widgets/brand_background.dart';

/// The one page type every GoRoute uses (`pageBuilder: (_, s) => AppPage(key: s.pageKey, child: ...)`).
///
/// Each page paints its own [BrandBackground], so the canvas slides WITH its content
/// and a pushed page never shows the page beneath through it (the old white flash /
/// overlap). The slide is direction-aware (RTL enters from the left), the page
/// underneath drifts 30% with a light dim, and the iOS edge swipe-back still works.
class AppPage<T> extends Page<T> {
  const AppPage({required this.child, super.key, super.name, super.arguments});

  final Widget child;

  @override
  Route<T> createRoute(BuildContext context) => _AppPageRoute<T>(this);
}

class _AppPageRoute<T> extends PageRoute<T> with CupertinoRouteTransitionMixin<T> {
  _AppPageRoute(AppPage<T> page) : super(settings: page);

  @override
  Widget buildContent(BuildContext context) => BrandBackground(child: (settings as AppPage<T>).child);

  @override
  String? get title => null;

  @override
  bool get maintainState => true;

  @override
  Duration get transitionDuration => AppMotion.page;

  @override
  Duration get reverseTransitionDuration => AppMotion.page;

  @override
  Widget buildTransitions(
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
    Widget child,
  ) {
    // Follow the finger 1:1 during a swipe-back; ease otherwise.
    final linear = popGestureInProgress;
    Animation<double> eased(Animation<double> a) =>
        linear ? a : CurvedAnimation(parent: a, curve: AppMotion.pageCurve, reverseCurve: AppMotion.pageCurve.flipped);
    final dir = Directionality.of(context) == TextDirection.rtl ? -1.0 : 1.0;
    // Cupertino's builder at a settled state = just its edge swipe-back detector; we own the motion.
    final swipeable = CupertinoRouteTransitionMixin.buildPageTransitions<T>(
      this,
      context,
      kAlwaysCompleteAnimation,
      kAlwaysDismissedAnimation,
      child,
    );
    final covered = eased(secondaryAnimation);
    return SlideTransition(
      position: eased(animation).drive(Tween(begin: Offset(dir, 0), end: Offset.zero)),
      child: SlideTransition(
        position: covered.drive(Tween(begin: Offset.zero, end: Offset(-dir * 0.3, 0))),
        child: Stack(
          fit: StackFit.expand,
          children: [
            swipeable,
            Positioned.fill(
              child: IgnorePointer(
                child: FadeTransition(opacity: covered, child: ColoredBox(color: AppColors.pageScrim)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
