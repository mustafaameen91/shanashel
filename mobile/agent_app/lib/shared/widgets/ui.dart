import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../theme/app_icons.dart';
import '../../theme/app_shadows.dart';
import '../../theme/app_sizes.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';

/// White radius-24 card with the dashboard's soft shadow.
class AppCard extends StatelessWidget {
  const AppCard({
    super.key,
    required this.child,
    this.onTap,
    this.onLongPress,
    this.padding = const EdgeInsets.all(Tokens.sLg),
    this.borderColor,
    this.radius = AppSizes.cardRadius,
  });

  final Widget child;
  final VoidCallback? onTap;
  final VoidCallback? onLongPress;
  final EdgeInsetsGeometry padding;
  final Color? borderColor;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final r = BorderRadius.circular(radius);
    return DecoratedBox(
      decoration: BoxDecoration(
        color: Tokens.surface,
        borderRadius: r,
        boxShadow: AppShadows.card,
        border: Border.all(color: borderColor ?? Tokens.line.withValues(alpha: 0.6)),
      ),
      child: Material(
        type: MaterialType.transparency,
        child: InkWell(
          borderRadius: r,
          onTap: onTap,
          onLongPress: onLongPress,
          child: Padding(padding: padding, child: child),
        ),
      ),
    );
  }
}

/// Primary CTA: teal → emerald gradient (web primary button).
class GradientButton extends StatelessWidget {
  const GradientButton({
    super.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.loading = false,
    this.expand = true,
  });

  final String label;
  final VoidCallback? onPressed;
  final IconData? icon;
  final bool loading;
  final bool expand;

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null && !loading;
    final r = BorderRadius.circular(AppSizes.controlRadius);
    return Opacity(
      opacity: enabled ? 1 : 0.55,
      child: DecoratedBox(
        decoration: BoxDecoration(
          gradient: AppGradients.primary,
          borderRadius: r,
          boxShadow: enabled ? AppShadows.primary : null,
        ),
        child: Material(
          type: MaterialType.transparency,
          child: InkWell(
            borderRadius: r,
            onTap: enabled ? onPressed : null,
            child: ConstrainedBox(
              constraints: BoxConstraints(
                minHeight: AppSizes.buttonHeight,
                minWidth: expand ? double.infinity : AppSizes.touch,
              ),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: Tokens.sLg),
                child: Row(
                  mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    if (loading)
                      const SizedBox.square(
                        dimension: AppSizes.iconMd,
                        child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.onBrand),
                      )
                    else if (icon != null)
                      Icon(icon, size: AppSizes.iconMd, color: AppColors.onBrand),
                    if (loading || icon != null) const SizedBox(width: Tokens.sSm),
                    Flexible(
                      child: Text(
                        label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppText.body.copyWith(color: AppColors.onBrand, fontWeight: FontWeight.w700),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Secondary action: tinted, compact, with icon.
class SoftButton extends StatelessWidget {
  const SoftButton({
    super.key,
    required this.label,
    required this.icon,
    required this.onPressed,
    this.color = Tokens.petrol,
  });

  final String label;
  final IconData icon;
  final VoidCallback? onPressed;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final r = BorderRadius.circular(AppSizes.controlRadius);
    return Material(
      color: AppColors.tint(color, 0.1),
      borderRadius: r,
      child: InkWell(
        borderRadius: r,
        onTap: onPressed,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: AppSizes.touch),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: Tokens.sMd),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(icon, size: AppSizes.iconSm, color: color),
                const SizedBox(width: 6),
                Flexible(
                  child: Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppText.caption.copyWith(color: color, fontWeight: FontWeight.w700),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Small rounded status badge.
class ToneBadge extends StatelessWidget {
  const ToneBadge(this.label, this.color, {super.key, this.icon});
  final String label;
  final Color color;
  final IconData? icon;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: Tokens.sSm, vertical: 2),
    decoration: BoxDecoration(
      color: AppColors.tint(color),
      borderRadius: BorderRadius.circular(Tokens.radiusFull),
    ),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (icon != null) ...[
          Icon(icon, size: AppSizes.iconXs, color: color),
          const SizedBox(width: Tokens.sXs),
        ],
        Flexible(
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: AppText.caption.copyWith(color: color, fontWeight: FontWeight.w700, height: 1.4),
          ),
        ),
      ],
    ),
  );
}

/// Numbers, phones, dates: always laid out LTR inside the RTL UI.
class Ltr extends StatelessWidget {
  const Ltr(this.text, {super.key, this.style, this.maxLines = 1});
  final String text;
  final TextStyle? style;
  final int maxLines;

  @override
  Widget build(BuildContext context) => Directionality(
    textDirection: TextDirection.ltr,
    child: Text(text, style: style, maxLines: maxLines, overflow: TextOverflow.ellipsis),
  );
}

/// 0–3 stars; tappable when [onChanged] is set (tap the current star to clear).
class StarsRow extends StatelessWidget {
  const StarsRow({super.key, required this.stars, this.onChanged, this.size = AppSizes.iconSm});
  final int stars;
  final ValueChanged<int>? onChanged;
  final double size;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisSize: MainAxisSize.min,
    children: List.generate(3, (i) {
      final on = i < stars;
      final icon = Icon(
        AppIcons.star,
        size: size,
        fill: on ? 1 : 0,
        color: on ? Tokens.amber : Tokens.line,
      );
      if (onChanged == null) return icon;
      return InkResponse(
        radius: AppSizes.touch / 2,
        onTap: () => onChanged!(stars == i + 1 ? 0 : i + 1),
        child: SizedBox.square(dimension: AppSizes.touch, child: Center(child: icon)),
      );
    }),
  );
}

/// Icon + one line of text in a semantic colour.
class IconLine extends StatelessWidget {
  const IconLine(this.icon, this.text, {super.key, this.color = Tokens.slate, this.maxLines = 1});
  final IconData icon;
  final String text;
  final Color color;
  final int maxLines;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tokens.sXs),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 3),
          child: Icon(icon, size: AppSizes.iconXs, color: color),
        ),
        const SizedBox(width: 6),
        Expanded(
          child: Text(
            text,
            maxLines: maxLines,
            overflow: TextOverflow.ellipsis,
            style: AppText.caption.copyWith(color: color == Tokens.slate ? Tokens.slate : color),
          ),
        ),
      ],
    ),
  );
}

class SectionTitle extends StatelessWidget {
  const SectionTitle(this.text, {super.key, this.trailing});
  final String text;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tokens.sXl, bottom: Tokens.sSm),
    child: Row(
      children: [
        Expanded(child: Text(text, style: AppText.bodyL.copyWith(fontWeight: FontWeight.w700))),
        ?trailing,
      ],
    ),
  );
}

class Dot extends StatelessWidget {
  const Dot(this.color, {super.key, this.size = AppSizes.dot});
  final Color color;
  final double size;
  @override
  Widget build(BuildContext context) => Container(
    width: size,
    height: size,
    decoration: BoxDecoration(color: color, shape: BoxShape.circle),
  );
}

/// Round initial avatar for people/clients.
class InitialAvatar extends StatelessWidget {
  const InitialAvatar(this.name, {super.key, this.size = AppSizes.avatar});
  final String name;
  final double size;
  @override
  Widget build(BuildContext context) => Container(
    width: size,
    height: size,
    alignment: Alignment.center,
    decoration: const BoxDecoration(gradient: AppGradients.primary, shape: BoxShape.circle),
    child: Text(
      name.trim().isEmpty ? '؟' : name.trim().characters.first,
      style: AppText.body.copyWith(color: AppColors.onBrand, fontWeight: FontWeight.w700, height: 1.2),
    ),
  );
}

/// Label/value row for detail cards.
class InfoRow extends StatelessWidget {
  const InfoRow(this.label, this.value, {super.key, this.ltr = false});
  final String label;
  final String value;
  final bool ltr;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 6),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(width: AppSizes.infoLabel, child: Text(label, style: AppText.caption)),
        Expanded(
          child: ltr
              ? Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: Ltr(value, style: AppText.body.copyWith(fontWeight: FontWeight.w600)),
                )
              : Text(value, style: AppText.body.copyWith(fontWeight: FontWeight.w600)),
        ),
      ],
    ),
  );
}
