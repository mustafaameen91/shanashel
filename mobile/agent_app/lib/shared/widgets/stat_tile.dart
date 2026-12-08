import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../theme/app_shadows.dart';
import '../../theme/app_sizes.dart';
import '../../theme/app_text.dart';
import '../../theme/tokens.g.dart';

/// Dashboard KPI tile: gradient by position (web `.stat`), label, big LTR value, optional hint.
class StatTile extends StatelessWidget {
  const StatTile({
    super.key,
    required this.index,
    required this.label,
    required this.value,
    required this.icon,
    this.hint,
    this.onTap,
  });

  final int index;
  final String label;
  final String value;
  final IconData icon;
  final String? hint;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final r = BorderRadius.circular(Tokens.radiusL);
    return DecoratedBox(
      decoration: BoxDecoration(gradient: AppGradients.stat(index), borderRadius: r, boxShadow: AppShadows.stat),
      child: Material(
        type: MaterialType.transparency,
        child: InkWell(
          borderRadius: r,
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(Tokens.sLg),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: Text(
                        label,
                        maxLines: 2,
                        style: AppText.caption.copyWith(color: AppColors.onBrandSoft(0.9), fontWeight: FontWeight.w600),
                      ),
                    ),
                    Container(
                      width: AppSizes.statIconBox,
                      height: AppSizes.statIconBox,
                      decoration: BoxDecoration(
                        color: AppColors.onBrandSoft(0.18),
                        borderRadius: BorderRadius.circular(Tokens.radiusM),
                        border: Border.all(color: AppColors.onBrandSoft(0.25)),
                      ),
                      child: Icon(icon, size: AppSizes.iconMd, color: AppColors.onBrand),
                    ),
                  ],
                ),
                const SizedBox(height: Tokens.sXs),
                Text(
                  value,
                  // pure numbers LTR; values with an Arabic unit ("17 د") read RTL
                  textDirection: RegExp(r'[\u0600-\u06FF]').hasMatch(value) ? TextDirection.rtl : TextDirection.ltr,
                  style: AppText.displayS.copyWith(
                    color: AppColors.onBrand,
                    fontSize: AppSizes.statValue,
                    fontWeight: FontWeight.w600,
                    height: 1.2,
                  ),
                ),
                if (hint != null)
                  Text(
                    hint!,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: AppText.caption.copyWith(color: AppColors.onBrandSoft(0.8)),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
