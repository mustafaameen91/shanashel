import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../theme/app_shadows.dart';
import '../../theme/app_sizes.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';

/// One tab: key, Arabic label, optional count (shown as a small LTR number).
typedef TabItem = ({String key, String label, int? count});

/// Horizontal pill tabs; the active pill carries the teal → emerald gradient.
class SegmentTabs extends StatelessWidget {
  const SegmentTabs({super.key, required this.items, required this.value, required this.onChanged});
  final List<TabItem> items;
  final String value;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) => SizedBox(
    height: AppSizes.touch + Tokens.sSm,
    child: ListView.separated(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.symmetric(horizontal: Tokens.sLg, vertical: Tokens.sXs),
      itemCount: items.length,
      separatorBuilder: (_, _) => const SizedBox(width: Tokens.sSm),
      itemBuilder: (_, i) {
        final it = items[i];
        final active = it.key == value;
        final fg = active ? AppColors.onBrand : Tokens.ink;
        final r = BorderRadius.circular(Tokens.radiusFull);
        return Center(
          child: AnimatedContainer(
            duration: const Duration(milliseconds: Tokens.motionSheet),
            curve: Curves.easeOutCubic,
            height: AppSizes.chipHeight + 2,
            decoration: BoxDecoration(
              gradient: active ? AppGradients.primary : null,
              color: active ? null : Tokens.surface,
              borderRadius: r,
              border: Border.all(color: active ? Colors.transparent : Tokens.line),
              boxShadow: active ? AppShadows.primary : null,
            ),
            child: Material(
              type: MaterialType.transparency,
              child: InkWell(
                borderRadius: r,
                onTap: () => onChanged(it.key),
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: Tokens.sMd + 2),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(it.label, style: AppText.caption.copyWith(color: fg, fontWeight: FontWeight.w700)),
                      if (it.count != null) ...[
                        const SizedBox(width: 6),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 6),
                          decoration: BoxDecoration(
                            color: active ? AppColors.onBrandSoft(0.22) : Tokens.paper,
                            borderRadius: r,
                          ),
                          child: Text(
                            '${it.count}',
                            textDirection: TextDirection.ltr,
                            style: AppText.caption.copyWith(color: fg, fontWeight: FontWeight.w700, height: 1.5),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
      },
    ),
  );
}
