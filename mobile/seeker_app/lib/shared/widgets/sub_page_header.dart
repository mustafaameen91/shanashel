import 'dart:ui';

import 'package:flutter/material.dart';

import '../../theme/app_icons.dart';
import '../../theme/app_shadows.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';

/// The one header for every pushed (sub) page.
///
/// Transparent over the mint canvas: a round white back chip at the start, a
/// centred title (+ optional subtitle) and optional round action chips at the
/// end. When content scrolls under it, a frosted white backing, hairline and
/// soft shadow fade in; at rest it is invisible chrome.
///
/// Use it inline at the top of a page's Column, as a [Scaffold.appBar], or
/// floated over a cover image (with [revealTitleOnScroll]).
class SubPageHeader extends StatefulWidget implements PreferredSizeWidget {
  const SubPageHeader({
    super.key,
    this.title = '',
    this.subtitle,
    this.actions = const [],
    this.onBack,
    this.revealTitleOnScroll = false,
    this.elevateOnScroll = true,
  });

  final String title;
  final String? subtitle;

  /// Shown at the end side, usually [HeaderChip]s.
  final List<Widget> actions;

  /// Defaults to popping the current route.
  final VoidCallback? onBack;

  /// For headers floated over a cover photo: the title stays hidden until the
  /// content scrolls under the header.
  final bool revealTitleOnScroll;

  /// Off where something directly below (e.g. a tab strip) already draws the
  /// edge.
  final bool elevateOnScroll;

  /// Bar height below the status bar: the 44pt chip + 8pt above and below.
  static const double height = HeaderChip.size + Tokens.sSm * 2;

  @override
  Size get preferredSize => const Size.fromHeight(height);

  @override
  State<SubPageHeader> createState() => _SubPageHeaderState();
}

class _SubPageHeaderState extends State<SubPageHeader> {
  ScrollNotificationObserverState? _observer;
  bool _scrolledUnder = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Same source Material's AppBar uses: the enclosing Scaffold's observer.
    _observer?.removeListener(_onScroll);
    _observer = ScrollNotificationObserver.maybeOf(context);
    _observer?.addListener(_onScroll);
  }

  @override
  void dispose() {
    _observer?.removeListener(_onScroll);
    super.dispose();
  }

  void _onScroll(ScrollNotification n) {
    if (n is! ScrollUpdateNotification ||
        n.depth != 0 ||
        n.metrics.axis != Axis.vertical) {
      return;
    }
    final under = n.metrics.extentBefore > 0;
    if (under != _scrolledUnder) setState(() => _scrolledUnder = under);
  }

  @override
  Widget build(BuildContext context) {
    const motion = Duration(milliseconds: Tokens.motionSheet);
    final canPop = ModalRoute.of(context)?.impliesAppBarDismissal ?? false;
    final subtitle = widget.subtitle;
    // Inline under a page's SafeArea the status-bar strip is outside our box;
    // extend the frosted backing up through it so it reads as one surface.
    // (SafeArea zeroes MediaQuery's top inset, so read the window's own.)
    final view = View.of(context);
    final overhang =
        view.padding.top / view.devicePixelRatio -
        MediaQuery.paddingOf(context).top;

    final titleBlock = AnimatedOpacity(
      opacity: !widget.revealTitleOnScroll || _scrolledUnder ? 1 : 0,
      duration: motion,
      curve: Curves.easeOut,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            widget.title,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            textAlign: TextAlign.center,
            style: AppText.title.copyWith(height: 1.3),
          ),
          if (subtitle != null && subtitle.isNotEmpty)
            Text(
              subtitle,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              textAlign: TextAlign.center,
              style: AppText.caption.copyWith(height: 1.3),
            ),
        ],
      ),
    );

    return Semantics(
      container: true,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          Positioned(
            top: -overhang,
            left: 0,
            right: 0,
            bottom: 0,
            child: IgnorePointer(
              child: AnimatedOpacity(
                opacity: widget.elevateOnScroll && _scrolledUnder ? 1 : 0,
                duration: motion,
                curve: Curves.easeOut,
                child: DecoratedBox(
                  decoration: const BoxDecoration(boxShadow: AppShadows.card),
                  child: ClipRect(
                    child: BackdropFilter(
                      filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
                      child: DecoratedBox(
                        decoration: BoxDecoration(
                          color: Tokens.surface.withValues(
                            alpha: 0.86,
                          ), // as the nav pill
                          border: const Border(
                            bottom: BorderSide(color: Tokens.line),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
          SafeArea(
            bottom: false,
            child: SizedBox(
              height: SubPageHeader.height,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: Tokens.sLg),
                child: NavigationToolbar(
                  leading: canPop
                      ? HeaderChip(
                          icon: AppIcons.back,
                          semanticLabel: MaterialLocalizations.of(
                            context,
                          ).backButtonTooltip,
                          onTap:
                              widget.onBack ??
                              () => Navigator.of(context).maybePop(),
                        )
                      : null,
                  middle: Semantics(header: true, child: titleBlock),
                  trailing: widget.actions.isEmpty
                      ? null
                      : Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            for (var i = 0; i < widget.actions.length; i++) ...[
                              if (i > 0) const SizedBox(width: Tokens.sSm),
                              widget.actions[i],
                            ],
                          ],
                        ),
                  middleSpacing: Tokens.sMd,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Round white icon button used in [SubPageHeader] and over photos.
class HeaderChip extends StatelessWidget {
  const HeaderChip({
    super.key,
    required this.icon,
    required this.semanticLabel,
    required this.onTap,
    this.color = Tokens.ink,
    this.fill = 0,
  });

  final IconData icon;
  final String semanticLabel;
  final VoidCallback? onTap;
  final Color color;

  /// Material Symbols fill (1 = solid, e.g. an active favourite).
  final double fill;

  /// 44pt: the minimum comfortable touch target.
  static const double size = Tokens.s3xl + Tokens.sMd;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: semanticLabel,
      child: DecoratedBox(
        decoration: const BoxDecoration(
          shape: BoxShape.circle,
          boxShadow: AppShadows.card,
        ),
        child: Material(
          color: Tokens.surface,
          shape: const CircleBorder(side: BorderSide(color: Tokens.line)),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: SizedBox.square(
              dimension: size,
              child: Icon(icon, size: 22, fill: fill, color: color),
            ),
          ),
        ),
      ),
    );
  }
}
