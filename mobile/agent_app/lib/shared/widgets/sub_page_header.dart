import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_motion.dart';
import '../../theme/app_shadows.dart';
import '../../theme/app_sizes.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';

/// The one page header, used as `Scaffold.appBar` on every page (tabs and pushed pages).
///
/// Transparent over the canvas; once the page's list scrolls under it, it fills with
/// paper and gains a soft drop shadow. A round back chip appears automatically on pushed
/// pages (it points to the start edge, so right in RTL). Safe-area aware.
class SubPageHeader extends StatefulWidget implements PreferredSizeWidget {
  const SubPageHeader({super.key, required this.title, this.subtitle, this.actions = const [], this.showBack});

  final String title;

  /// Secondary line, 13 slate (a phone number, a count, a scope).
  final String? subtitle;

  /// Round chips at the end edge, usually [HeaderAction]s.
  final List<Widget> actions;

  /// Defaults to "this route can be popped".
  final bool? showBack;

  @override
  Size get preferredSize => const Size.fromHeight(AppSizes.headerHeight);

  @override
  State<SubPageHeader> createState() => _SubPageHeaderState();
}

class _SubPageHeaderState extends State<SubPageHeader> {
  ScrollNotificationObserverState? _observer;
  bool _scrolled = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _observer?.removeListener(_onScroll);
    _observer = ScrollNotificationObserver.maybeOf(context); // provided by Scaffold
    _observer?.addListener(_onScroll);
  }

  @override
  void dispose() {
    _observer?.removeListener(_onScroll);
    super.dispose();
  }

  void _onScroll(ScrollNotification n) {
    // Only the page's own vertical list (not the board's horizontal columns or nested lists).
    if (n is! ScrollUpdateNotification || n.depth != 0 || n.metrics.axis != Axis.vertical) return;
    final scrolled = n.metrics.extentBefore > 0;
    if (scrolled != _scrolled) setState(() => _scrolled = scrolled);
  }

  @override
  Widget build(BuildContext context) {
    final back = widget.showBack ?? (ModalRoute.of(context)?.impliesAppBarDismissal ?? false);
    return AnimatedContainer(
      duration: const Duration(milliseconds: Tokens.motionSheet),
      curve: AppMotion.pageCurve,
      decoration: BoxDecoration(
        color: _scrolled ? AppColors.headerScrolled : AppColors.headerScrolled.withValues(alpha: 0),
        boxShadow: _scrolled ? AppShadows.header : const [],
      ),
      padding: EdgeInsetsDirectional.only(
        top: MediaQuery.paddingOf(context).top,
        start: back ? Tokens.sMd : Tokens.sLg,
        end: Tokens.sMd,
      ),
      child: SizedBox(
        height: AppSizes.headerHeight,
        child: Row(
          children: [
            if (back) ...[
              HeaderAction(icon: AppIcons.back, tooltip: 'رجوع', onPressed: () => Navigator.maybePop(context)),
              const SizedBox(width: Tokens.sSm),
            ],
            Expanded(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Semantics(
                    header: true,
                    child: Text(widget.title, style: AppText.headerTitle, maxLines: 1, overflow: TextOverflow.ellipsis),
                  ),
                  if (widget.subtitle != null)
                    Text(widget.subtitle!, style: AppText.caption, maxLines: 1, overflow: TextOverflow.ellipsis),
                ],
              ),
            ),
            for (final a in widget.actions) ...[const SizedBox(width: Tokens.sXs), a],
          ],
        ),
      ),
    );
  }
}

/// A round white header chip (44pt touch target) with a soft shadow: back, bell, settings,
/// transfers, filters. [badge] > 0 shows a count; [active] tints the icon petrol (a filter
/// is applied); [label] turns it into a pill ("قراءة الكل"). With [onPressed] null it is
/// purely visual, for use as a [PopupMenuButton.child].
class HeaderAction extends StatelessWidget {
  const HeaderAction({
    super.key,
    required this.icon,
    required this.tooltip,
    this.onPressed,
    this.badge = 0,
    this.active = false,
    this.label,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback? onPressed;
  final int badge;
  final bool active;
  final String? label;

  @override
  Widget build(BuildContext context) {
    final color = active || label != null ? Tokens.petrol : Tokens.ink;
    Widget chip = Container(
      height: AppSizes.headerChip,
      constraints: const BoxConstraints(minWidth: AppSizes.headerChip),
      padding: label == null ? null : const EdgeInsetsDirectional.only(start: Tokens.sMd, end: Tokens.sLg),
      decoration: BoxDecoration(
        color: Tokens.surface,
        borderRadius: BorderRadius.circular(Tokens.radiusFull),
        boxShadow: AppShadows.card,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(icon, size: AppSizes.iconMd, color: color),
          if (label != null) ...[
            const SizedBox(width: Tokens.sXs),
            Text(label!, style: AppText.caption.copyWith(color: color, fontWeight: FontWeight.w600)),
          ],
        ],
      ),
    );
    if (badge > 0) {
      chip = Badge(label: Text(badge > 99 ? '99+' : '$badge'), offset: const Offset(-2, -2), child: chip);
    }
    chip = SizedBox(height: AppSizes.touch, child: Center(child: chip));
    if (onPressed == null) return chip;
    return Tooltip(
      message: tooltip,
      child: Semantics(
        button: true,
        label: tooltip,
        excludeSemantics: true,
        child: InkResponse(
          onTap: onPressed,
          radius: AppSizes.touch / 2,
          containedInkWell: false,
          highlightShape: BoxShape.circle,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minWidth: AppSizes.touch),
            child: chip,
          ),
        ),
      ),
    );
  }
}
